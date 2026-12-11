package com.courtbook.courtbook.booking;

import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.courtbook.courtbook.common.AppException;

@Component
public class BookingStateMachine {

    private static final Map<BookingStatus, Set<BookingStatus>> ALLOWED_TRANSITIONS = Map.of(
            BookingStatus.HELD, Set.of(
                    BookingStatus.PENDING_PAYMENT,
                    BookingStatus.CONFIRMED,
                    BookingStatus.CANCELLED,
                    BookingStatus.EXPIRED),
            BookingStatus.PENDING_PAYMENT, Set.of(
                    BookingStatus.CONFIRMED,
                    BookingStatus.CANCELLED,
                    BookingStatus.EXPIRED,
                    BookingStatus.HELD),
            BookingStatus.CONFIRMED, Set.of(BookingStatus.CANCELLED),
            BookingStatus.CANCELLED, Set.of(BookingStatus.REFUNDED),
            BookingStatus.EXPIRED, Set.of(),
            BookingStatus.REFUNDED, Set.of());

    public void transition(Booking booking, BookingStatus targetStatus) {
        BookingStatus currentStatus = booking.getStatus();
        Set<BookingStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(currentStatus, Set.of());
        if (!allowed.contains(targetStatus)) {
            throw AppException.conflict(
                    "INVALID_STATE_CHANGE",
                    "Cannot change booking status from " + currentStatus + " to " + targetStatus);
        }
        booking.setStatus(targetStatus);
    }
}
