package com.courtbook.courtbook.admin;

import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.courtbook.courtbook.user.UserStatus;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Super Admin", description = "Endpoints for managing court owners, courts, and platform stats")
@SecurityRequirement(name = "bearerAuth")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/owners")
    @Operation(summary = "List court owners with optional status filter, search, and pagination")
    public PagedResponse<AdminOwnerDto> getOwners(
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return adminService.getOwners(status, search, page, size);
    }

    @PatchMapping("/owners/{id}/status")
    @Operation(summary = "Approve, reject, block, or unblock a court owner")
    public AdminOwnerDto updateOwnerStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateOwnerStatusRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        UUID adminId = UUID.fromString(jwt.getSubject());
        return adminService.updateOwnerStatus(id, request, adminId);
    }

    @GetMapping("/courts")
    @Operation(summary = "List all courts with pagination")
    public PagedResponse<AdminCourtDto> getCourts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return adminService.getCourts(page, size);
    }

    @PatchMapping("/courts/{id}/active")
    @Operation(summary = "Take down or restore a court listing")
    public AdminCourtDto updateCourtActive(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateCourtActiveRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        UUID adminId = UUID.fromString(jwt.getSubject());
        return adminService.updateCourtActive(id, request, adminId);
    }

    @GetMapping("/stats")
    @Operation(summary = "Get platform summary statistics")
    public AdminStatsDto getStats() {
        return adminService.getStats();
    }
}
