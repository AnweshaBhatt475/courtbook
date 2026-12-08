package com.courtbook.courtbook.court;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.courtbook.courtbook.admin.PagedResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/owner/courts")
@Tag(name = "Owner Courts", description = "Court management endpoints for authenticated OWNER accounts")
@SecurityRequirement(name = "bearerAuth")
public class OwnerCourtController {

    private final CourtService courtService;

    public OwnerCourtController(CourtService courtService) {
        this.courtService = courtService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new court (requires ACTIVE owner status)")
    public OwnerCourtDto createCourt(
            @Valid @RequestBody CourtRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return courtService.createCourt(ownerId, request);
    }

    @GetMapping
    @Operation(summary = "List courts owned by the authenticated owner (newest first)")
    public PagedResponse<OwnerCourtDto> getMyCourts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return courtService.getMyCourts(ownerId, page, size);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a single court owned by the authenticated owner")
    public OwnerCourtDto getMyCourt(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return courtService.getMyCourt(ownerId, id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a court owned by the authenticated owner")
    public OwnerCourtDto updateMyCourt(
            @PathVariable UUID id,
            @Valid @RequestBody CourtRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return courtService.updateMyCourt(ownerId, id, request);
    }
}
