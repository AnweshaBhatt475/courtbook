package com.courtbook.courtbook.slot;

import java.util.List;
import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/owner/courts/{courtId}/slot-templates")
@Tag(name = "Owner Slot Templates", description = "Weekly slot timing and pricing management for court owners")
@SecurityRequirement(name = "bearerAuth")
public class OwnerSlotController {

    private final SlotService slotService;

    public OwnerSlotController(SlotService slotService) {
        this.slotService = slotService;
    }

    @GetMapping
    @Operation(summary = "Get all weekly slot templates for an owner's court")
    public List<SlotTemplateDto> getSlotTemplates(
            @PathVariable UUID courtId,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return slotService.getOwnerSlotTemplates(ownerId, courtId);
    }

    @PutMapping
    @Operation(summary = "Replace the full weekly set of slot templates for an owner's court")
    public List<SlotTemplateDto> replaceSlotTemplates(
            @PathVariable UUID courtId,
            @RequestBody List<SlotTemplateRequest> requests,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return slotService.replaceSlotTemplates(ownerId, courtId, requests);
    }
}
