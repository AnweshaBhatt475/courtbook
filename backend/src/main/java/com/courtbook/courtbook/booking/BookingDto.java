package com.courtbook.courtbook.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonFormat;

public record BookingDto(
        UUID id,
        String bookingRef,
        UUID userId,
        UUID courtId,
        String courtName,
        LocalDate slotDate,
        @JsonFormat(pattern = "HH:mm:ss") LocalTime startTime,
        @JsonFormat(pattern = "HH:mm:ss") LocalTime endTime,
        long amountPaise,
        BookingStatus status,
        Instant holdExpiresAt,
        Instant createdAt) {

    public static BookingDto from(Booking booking) {
        return new BookingDto(
                booking.getId(),
                booking.getBookingRef(),
                booking.getUser().getId(),
                booking.getCourt().getId(),
                booking.getCourt().getName(),
                booking.getSlotDate(),
                booking.getStartTime(),
                booking.getEndTime(),
                booking.getAmountPaise(),
                booking.getStatus(),
                booking.getHoldExpiresAt(),
                booking.getCreatedAt());
    }
}
