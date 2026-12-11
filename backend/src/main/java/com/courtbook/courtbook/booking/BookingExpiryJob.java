package com.courtbook.courtbook.booking;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class BookingExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(BookingExpiryJob.class);

    private final BookingRepository bookingRepository;
    private final BookingStateMachine stateMachine;
    private final SlotHoldService slotHoldService;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    @Autowired
    public BookingExpiryJob(
            BookingRepository bookingRepository,
            BookingStateMachine stateMachine,
            SlotHoldService slotHoldService,
            TransactionTemplate transactionTemplate) {
        this(
                bookingRepository,
                stateMachine,
                slotHoldService,
                transactionTemplate,
                Clock.system(ZoneId.of("Asia/Kolkata")));
    }

    BookingExpiryJob(
            BookingRepository bookingRepository,
            BookingStateMachine stateMachine,
            SlotHoldService slotHoldService,
            TransactionTemplate transactionTemplate,
            Clock clock) {
        this.bookingRepository = bookingRepository;
        this.stateMachine = stateMachine;
        this.slotHoldService = slotHoldService;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    // TODO: Add ShedLock (@SchedulerLock) before running multiple backend instances.
    @Scheduled(fixedDelay = 30_000)
    public void expireOverdueHolds() {
        List<Booking> expiredHolds = bookingRepository.findExpiredHolds(
                BookingStatus.HELD,
                Instant.now(clock));

        for (Booking hold : expiredHolds) {
            try {
                boolean expired = Boolean.TRUE.equals(transactionTemplate.execute(status -> {
                    Booking current = bookingRepository.findByIdAndUserIdWithCourt(
                                    hold.getId(),
                                    hold.getUser().getId())
                            .orElse(null);
                    if (current == null || current.getStatus() != BookingStatus.HELD) {
                        return false;
                    }
                    stateMachine.transition(current, BookingStatus.EXPIRED);
                    bookingRepository.save(current);
                    return true;
                }));

                if (expired) {
                    try {
                        slotHoldService.release(
                                hold.getCourt().getId(),
                                hold.getSlotDate(),
                                hold.getStartTime(),
                                hold.getUser().getId());
                    } catch (RuntimeException ex) {
                        log.warn("Expired booking {} in DB, but failed to release Redis key", hold.getId(), ex);
                    }
                }
            } catch (ObjectOptimisticLockingFailureException ex) {
                log.debug("Booking {} was concurrently updated while expiring", hold.getId());
            } catch (RuntimeException ex) {
                log.error("Failed to expire booking {}", hold.getId(), ex);
            }
        }
    }
}
