package com.courtbook.courtbook.slot;

import java.time.LocalTime;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record SlotTemplateRequest(
        @Schema(description = "Day of week (1 = Monday, 7 = Sunday)", example = "1")
        @NotNull(message = "dayOfWeek is required")
        @Min(value = 1, message = "dayOfWeek must be between 1 and 7")
        @Max(value = 7, message = "dayOfWeek must be between 1 and 7")
        Integer dayOfWeek,

        @Schema(type = "string", example = "06:00")
        @NotNull(message = "startTime is required")
        LocalTime startTime,

        @Schema(type = "string", example = "07:00")
        @NotNull(message = "endTime is required")
        LocalTime endTime,

        @Schema(description = "Slot price in paise (100 to 1000000)", example = "50000")
        @NotNull(message = "pricePaise is required")
        @Min(value = 100, message = "pricePaise must be between 100 and 1000000")
        @Max(value = 1000000, message = "pricePaise must be between 100 and 1000000")
        Long pricePaise) {
}
