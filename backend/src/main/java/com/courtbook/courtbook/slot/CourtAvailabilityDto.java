package com.courtbook.courtbook.slot;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CourtAvailabilityDto(
        UUID courtId,
        LocalDate date,
        List<AvailabilitySlotDto> slots) {
}
