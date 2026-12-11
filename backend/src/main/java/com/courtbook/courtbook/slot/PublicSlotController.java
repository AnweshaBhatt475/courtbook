package com.courtbook.courtbook.slot;

import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/courts")
@Tag(name = "Public Courts", description = "Public court discovery and slot availability endpoints")
public class PublicSlotController {

    private final SlotService slotService;

    public PublicSlotController(SlotService slotService) {
        this.slotService = slotService;
    }

    @GetMapping("/{id}/availability")
    @Operation(summary = "Get slot availability for an active court on a given date (YYYY-MM-DD)")
    public CourtAvailabilityDto getAvailability(
            @PathVariable UUID id,
            @RequestParam(required = false) String date) {
        return slotService.getAvailability(id, date);
    }
}
