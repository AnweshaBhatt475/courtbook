package com.courtbook.courtbook.booking;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.courtbook.courtbook.admin.PagedResponse;
import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.slot.SlotTemplate;
import com.courtbook.courtbook.slot.SlotTemplateRepository;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

@Service
public class BookingService {

    private static final Logger log = LoggerFactory.getLogger(BookingService.class);
    private static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");
    private static final int MAX_BOOKING_DAYS_AHEAD = 30;

    public record HoldResult(BookingDto booking, boolean created) {
    }

    private final BookingRepository bookingRepository;
    private final CourtRepository courtRepository;
    private final SlotTemplateRepository slotTemplateRepository;
    private final UserRepository userRepository;
    private final SlotHoldService slotHoldService;
    private final BookingStateMachine stateMachine;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    @Autowired
    public BookingService(
            BookingRepository bookingRepository,
            CourtRepository courtRepository,
            SlotTemplateRepository slotTemplateRepository,
            UserRepository userRepository,
            SlotHoldService slotHoldService,
            BookingStateMachine stateMachine,
            TransactionTemplate transactionTemplate) {
        this(
                bookingRepository,
                courtRepository,
                slotTemplateRepository,
                userRepository,
                slotHoldService,
                stateMachine,
                transactionTemplate,
                Clock.system(IST_ZONE));
    }

    BookingService(
            BookingRepository bookingRepository,
            CourtRepository courtRepository,
            SlotTemplateRepository slotTemplateRepository,
            UserRepository userRepository,
            SlotHoldService slotHoldService,
            BookingStateMachine stateMachine,
            TransactionTemplate transactionTemplate,
            Clock clock) {
        this.bookingRepository = bookingRepository;
        this.courtRepository = courtRepository;
        this.slotTemplateRepository = slotTemplateRepository;
        this.userRepository = userRepository;
        this.slotHoldService = slotHoldService;
        this.stateMachine = stateMachine;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    public HoldResult holdSlot(UUID userId, String idempotencyKey, HoldBookingRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw AppException.badRequest("Idempotency-Key header is required");
        }
        String normalizedKey = idempotencyKey.trim();
        if (normalizedKey.length() > 100) {
            throw AppException.badRequest("Idempotency-Key must be at most 100 characters");
        }

        User user = requireActiveCustomer(userId);

        Booking existing = bookingRepository.findByUserIdAndIdempotencyKeyWithCourt(userId, normalizedKey)
                .orElse(null);
        if (existing != null) {
            return new HoldResult(BookingDto.from(existing), false);
        }

        Court court = courtRepository.findByIdWithOwner(request.courtId())
                .filter(c -> c.isActive() && c.getOwner().getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> AppException.notFound("Court not found"));

        LocalDate slotDate = request.date();
        LocalTime startTime = request.startTime();
        validateSlotWindow(slotDate, startTime);

        short dayOfWeek = (short) slotDate.getDayOfWeek().getValue();
        SlotTemplate template = slotTemplateRepository
                .findByCourtIdAndDayOfWeekAndStartTimeAndActiveTrue(court.getId(), dayOfWeek, startTime)
                .orElseThrow(() -> AppException.badRequest("Selected slot is not available for this court"));

        boolean acquired = slotHoldService.tryHold(court.getId(), slotDate, startTime, userId);
        if (!acquired) {
            Booking raceExisting = bookingRepository.findByUserIdAndIdempotencyKeyWithCourt(userId, normalizedKey)
                    .orElse(null);
            if (raceExisting != null) {
                return new HoldResult(BookingDto.from(raceExisting), false);
            }
            throw AppException.conflict("SLOT_TAKEN", "This slot is currently held or booked");
        }

        try {
            BookingDto created = transactionTemplate.execute(status -> {
                Booking insideExisting = bookingRepository
                        .findByUserIdAndIdempotencyKeyWithCourt(userId, normalizedKey)
                        .orElse(null);
                if (insideExisting != null) {
                    return BookingDto.from(insideExisting);
                }

                Booking booking = new Booking();
                booking.setBookingRef(generateBookingRef());
                booking.setUser(user);
                booking.setCourt(court);
                booking.setSlotDate(slotDate);
                booking.setStartTime(template.getStartTime());
                booking.setEndTime(template.getEndTime());
                booking.setAmountPaise(template.getPricePaise());
                booking.setStatus(BookingStatus.HELD);
                booking.setHoldExpiresAt(Instant.now(clock).plus(slotHoldService.getHoldDuration()));
                booking.setIdempotencyKey(normalizedKey);

                Booking saved = bookingRepository.saveAndFlush(booking);
                return BookingDto.from(saved);
            });
            return new HoldResult(created, true);
        } catch (DataIntegrityViolationException ex) {
            Booking idempotentMatch = bookingRepository
                    .findByUserIdAndIdempotencyKeyWithCourt(userId, normalizedKey)
                    .orElse(null);
            if (idempotentMatch != null) {
                return new HoldResult(BookingDto.from(idempotentMatch), false);
            }
            releaseHoldQuietly(court.getId(), slotDate, startTime, userId);
            throw AppException.conflict("SLOT_TAKEN", "This slot is currently held or booked");
        } catch (RuntimeException ex) {
            releaseHoldQuietly(court.getId(), slotDate, startTime, userId);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public PagedResponse<BookingDto> getMyBookings(UUID userId, int page, int size) {
        requireActiveCustomer(userId);
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100));
        return PagedResponse.from(bookingRepository.findSummariesByUserId(userId, pageable));
    }

    @Transactional(readOnly = true)
    public BookingDto getBooking(UUID userId, UUID bookingId) {
        requireActiveCustomer(userId);
        Booking booking = bookingRepository.findByIdAndUserIdWithCourt(bookingId, userId)
                .orElseThrow(() -> AppException.notFound("Booking not found"));
        return BookingDto.from(booking);
    }

    @Transactional
    public BookingDto cancelBooking(UUID userId, UUID bookingId) {
        requireActiveCustomer(userId);
        Booking booking = bookingRepository.findByIdAndUserIdWithCourt(bookingId, userId)
                .orElseThrow(() -> AppException.notFound("Booking not found"));

        if (booking.getStatus() != BookingStatus.HELD) {
            throw AppException.conflict("INVALID_STATE_CHANGE", "Only held bookings can be cancelled");
        }

        stateMachine.transition(booking, BookingStatus.CANCELLED);
        Booking saved = bookingRepository.save(booking);
        slotHoldService.release(
                saved.getCourt().getId(),
                saved.getSlotDate(),
                saved.getStartTime(),
                userId);
        return BookingDto.from(saved);
    }

    private User requireActiveCustomer(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> AppException.unauthorized("User not found"));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw AppException.forbidden("Your account is not active");
        }
        return user;
    }

    private void validateSlotWindow(LocalDate slotDate, LocalTime startTime) {
        LocalDate today = LocalDate.now(clock);
        if (slotDate.isBefore(today)) {
            throw AppException.badRequest("Slot date cannot be in the past");
        }
        if (slotDate.isAfter(today.plusDays(MAX_BOOKING_DAYS_AHEAD))) {
            throw AppException.badRequest("Slot date cannot be more than 30 days ahead");
        }
        ZonedDateTime slotStart = ZonedDateTime.of(slotDate, startTime, IST_ZONE);
        if (!slotStart.isAfter(ZonedDateTime.now(clock))) {
            throw AppException.badRequest("Slot start time must be in the future");
        }
    }

    private void releaseHoldQuietly(UUID courtId, LocalDate slotDate, LocalTime startTime, UUID userId) {
        try {
            slotHoldService.release(courtId, slotDate, startTime, userId);
        } catch (RuntimeException ex) {
            log.warn("Failed to release Redis hold for court {} on {} {}", courtId, slotDate, startTime, ex);
        }
    }

    private static String generateBookingRef() {
        return "CB-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
    }
}
