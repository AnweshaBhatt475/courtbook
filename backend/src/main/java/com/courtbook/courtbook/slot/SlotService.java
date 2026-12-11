package com.courtbook.courtbook.slot;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.courtbook.courtbook.booking.BookingRepository;
import com.courtbook.courtbook.booking.BookingStatus;
import com.courtbook.courtbook.booking.SlotBookingStatus;
import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

@Service
public class SlotService {

    private static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");
    private static final long MIN_PRICE_PAISE = 100L;
    private static final long MAX_PRICE_PAISE = 1_000_000L;
    private static final int MAX_BOOKING_DAYS_AHEAD = 30;

    private static final List<BookingStatus> BLOCKING_BOOKING_STATUSES = List.of(
            BookingStatus.HELD,
            BookingStatus.PENDING_PAYMENT,
            BookingStatus.CONFIRMED);

    private final SlotTemplateRepository slotTemplateRepository;
    private final CourtRepository courtRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final Clock clock;

    @Autowired
    public SlotService(
            SlotTemplateRepository slotTemplateRepository,
            CourtRepository courtRepository,
            UserRepository userRepository,
            BookingRepository bookingRepository) {
        this(slotTemplateRepository, courtRepository, userRepository, bookingRepository, Clock.system(IST_ZONE));
    }

    SlotService(
            SlotTemplateRepository slotTemplateRepository,
            CourtRepository courtRepository,
            UserRepository userRepository,
            BookingRepository bookingRepository,
            Clock clock) {
        this.slotTemplateRepository = slotTemplateRepository;
        this.courtRepository = courtRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.clock = clock;
    }

    SlotService(
            SlotTemplateRepository slotTemplateRepository,
            CourtRepository courtRepository,
            UserRepository userRepository,
            Clock clock) {
        this(slotTemplateRepository, courtRepository, userRepository, null, clock);
    }

    @Transactional(readOnly = true)
    public List<SlotTemplateDto> getOwnerSlotTemplates(UUID ownerId, UUID courtId) {
        requireActiveOwnerAndCourt(ownerId, courtId);
        return slotTemplateRepository.findByCourtIdOrderByDayOfWeekAscStartTimeAsc(courtId)
                .stream()
                .map(SlotTemplateDto::from)
                .toList();
    }

    @Transactional
    public List<SlotTemplateDto> replaceSlotTemplates(
            UUID ownerId,
            UUID courtId,
            List<SlotTemplateRequest> requests) {
        Court court = requireActiveOwnerAndCourt(ownerId, courtId);
        List<SlotTemplateRequest> validated = validateAndSortWeeklySlots(requests);

        slotTemplateRepository.deleteByCourtId(courtId);
        slotTemplateRepository.flush();

        if (validated.isEmpty()) {
            return List.of();
        }

        List<SlotTemplate> entities = validated.stream()
                .map(req -> {
                    SlotTemplate template = new SlotTemplate();
                    template.setCourt(court);
                    template.setDayOfWeek(req.dayOfWeek().shortValue());
                    template.setStartTime(req.startTime());
                    template.setEndTime(req.endTime());
                    template.setPricePaise(req.pricePaise());
                    template.setActive(true);
                    return template;
                })
                .toList();

        return slotTemplateRepository.saveAll(entities)
                .stream()
                .map(SlotTemplateDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public CourtAvailabilityDto getAvailability(UUID courtId, String dateParam) {
        LocalDate date = parseAndValidateAvailabilityDate(dateParam);

        if (!courtRepository.isPublicCourtActive(courtId, UserStatus.ACTIVE)) {
            throw AppException.notFound("Court not found");
        }

        short dayOfWeek = (short) date.getDayOfWeek().getValue();
        List<SlotTemplate> templates = slotTemplateRepository
                .findByCourtIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(courtId, dayOfWeek);

        Map<LocalTime, BookingStatus> activeSlotBookings = findActiveSlotBookings(courtId, date);
        ZonedDateTime nowIst = ZonedDateTime.now(clock);

        List<AvailabilitySlotDto> slots = templates.stream()
                .map(template -> new AvailabilitySlotDto(
                        template.getStartTime(),
                        template.getEndTime(),
                        template.getPricePaise(),
                        resolveSlotStatus(date, template.getStartTime(), nowIst, activeSlotBookings)))
                .toList();

        return new CourtAvailabilityDto(courtId, date, slots);
    }

    private Court requireActiveOwnerAndCourt(UUID ownerId, UUID courtId) {
        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> AppException.notFound("Owner not found"));

        if (owner.getStatus() != UserStatus.ACTIVE) {
            throw new AppException(
                    HttpStatus.FORBIDDEN,
                    "OWNER_NOT_APPROVED",
                    "Your account is waiting for admin approval");
        }

        return courtRepository.findByIdAndOwnerId(courtId, ownerId)
                .orElseThrow(() -> AppException.notFound("Court not found"));
    }

    private static List<SlotTemplateRequest> validateAndSortWeeklySlots(List<SlotTemplateRequest> requests) {
        if (requests == null) {
            throw validationFailed("Slot templates list is required");
        }

        for (int i = 0; i < requests.size(); i++) {
            SlotTemplateRequest slot = requests.get(i);
            String prefix = "Slot #" + (i + 1) + ": ";

            if (slot == null) {
                throw validationFailed(prefix + "slot entry cannot be null");
            }
            if (slot.dayOfWeek() == null || slot.dayOfWeek() < 1 || slot.dayOfWeek() > 7) {
                throw validationFailed(prefix + "dayOfWeek must be between 1 (Monday) and 7 (Sunday)");
            }
            if (slot.startTime() == null || slot.endTime() == null) {
                throw validationFailed(prefix + "startTime and endTime are required");
            }
            if (!isOnTheHour(slot.startTime())) {
                throw validationFailed(prefix + "startTime must start on the hour (e.g. 06:00)");
            }
            if (!isOnTheHour(slot.endTime())) {
                throw validationFailed(prefix + "endTime must be on the hour (e.g. 07:00)");
            }
            if (!slot.endTime().isAfter(slot.startTime())
                    || Duration.between(slot.startTime(), slot.endTime()).toMinutes() != 60) {
                throw validationFailed(prefix + "each slot must be exactly 60 minutes within the same day");
            }
            if (slot.pricePaise() == null
                    || slot.pricePaise() < MIN_PRICE_PAISE
                    || slot.pricePaise() > MAX_PRICE_PAISE) {
                throw validationFailed(prefix + "pricePaise must be between 100 and 1000000");
            }
        }

        List<SlotTemplateRequest> sorted = requests.stream()
                .sorted(Comparator.comparingInt(SlotTemplateRequest::dayOfWeek)
                        .thenComparing(SlotTemplateRequest::startTime))
                .toList();

        for (int i = 1; i < sorted.size(); i++) {
            SlotTemplateRequest prev = sorted.get(i - 1);
            SlotTemplateRequest curr = sorted.get(i);
            if (prev.dayOfWeek().equals(curr.dayOfWeek())
                    && curr.startTime().isBefore(prev.endTime())) {
                throw validationFailed(
                        "Day " + curr.dayOfWeek() + ": overlapping slot at " + curr.startTime());
            }
        }

        return sorted;
    }

    private LocalDate parseAndValidateAvailabilityDate(String dateParam) {
        if (dateParam == null || dateParam.isBlank()) {
            throw AppException.badRequest("date query parameter is required (YYYY-MM-DD)");
        }

        final LocalDate date;
        try {
            date = LocalDate.parse(dateParam.trim());
        } catch (DateTimeParseException ex) {
            throw AppException.badRequest("Invalid date format. Expected YYYY-MM-DD");
        }

        LocalDate today = LocalDate.now(clock);
        if (date.isBefore(today)) {
            throw AppException.badRequest("Date cannot be in the past");
        }
        if (date.isAfter(today.plusDays(MAX_BOOKING_DAYS_AHEAD))) {
            throw AppException.badRequest("Date cannot be more than 30 days ahead");
        }
        return date;
    }

    private Map<LocalTime, BookingStatus> findActiveSlotBookings(UUID courtId, LocalDate date) {
        if (bookingRepository == null) {
            return Map.of();
        }
        return bookingRepository.findActiveSlotBookings(courtId, date, BLOCKING_BOOKING_STATUSES)
                .stream()
                .collect(Collectors.toMap(
                        SlotBookingStatus::startTime,
                        SlotBookingStatus::status,
                        (a, b) -> a == BookingStatus.CONFIRMED ? a : b));
    }

    private static SlotStatus resolveSlotStatus(
            LocalDate date,
            LocalTime startTime,
            ZonedDateTime nowIst,
            Map<LocalTime, BookingStatus> activeSlotBookings) {
        BookingStatus bookingStatus = activeSlotBookings.get(startTime);
        if (bookingStatus == BookingStatus.CONFIRMED) {
            return SlotStatus.BOOKED;
        }
        if (bookingStatus == BookingStatus.HELD || bookingStatus == BookingStatus.PENDING_PAYMENT) {
            return SlotStatus.HELD;
        }
        ZonedDateTime slotStart = ZonedDateTime.of(date, startTime, IST_ZONE);
        if (slotStart.isBefore(nowIst)) {
            return SlotStatus.PAST;
        }
        return SlotStatus.AVAILABLE;
    }

    private static boolean isOnTheHour(LocalTime time) {
        return time.getMinute() == 0 && time.getSecond() == 0 && time.getNano() == 0;
    }

    private static AppException validationFailed(String message) {
        return new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", message);
    }
}
