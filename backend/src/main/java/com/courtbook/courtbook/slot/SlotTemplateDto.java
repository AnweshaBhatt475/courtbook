package com.courtbook.courtbook.slot;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonFormat;

public record SlotTemplateDto(
        UUID id,
        UUID courtId,
        short dayOfWeek,
        @JsonFormat(pattern = "HH:mm") LocalTime startTime,
        @JsonFormat(pattern = "HH:mm") LocalTime endTime,
        long pricePaise,
        boolean active,
        Instant createdAt) {

    public static SlotTemplateDto from(SlotTemplate entity) {
        return new SlotTemplateDto(
                entity.getId(),
                entity.getCourt().getId(),
                entity.getDayOfWeek(),
                entity.getStartTime(),
                entity.getEndTime(),
                entity.getPricePaise(),
                entity.isActive(),
                entity.getCreatedAt());
    }
}
