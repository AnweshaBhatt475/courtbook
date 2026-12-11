package com.courtbook.courtbook.booking;

import java.time.LocalTime;

public record SlotBookingStatus(LocalTime startTime, BookingStatus status) {
}
