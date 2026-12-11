package com.courtbook.courtbook.slot;

import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

public record AvailabilitySlotDto(
        @JsonFormat(pattern = "HH:mm") LocalTime startTime,
        @JsonFormat(pattern = "HH:mm") LocalTime endTime,
        long pricePaise,
        SlotStatus status) {
}
