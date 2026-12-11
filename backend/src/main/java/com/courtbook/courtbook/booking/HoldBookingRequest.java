package com.courtbook.courtbook.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

public record HoldBookingRequest(
        @NotNull(message = "courtId is required")
        UUID courtId,

        @Schema(type = "string", example = "2026-12-12")
        @NotNull(message = "date is required")
        LocalDate date,

        @Schema(type = "string", example = "18:00:00")
        @NotNull(message = "startTime is required")
        LocalTime startTime) {
}
