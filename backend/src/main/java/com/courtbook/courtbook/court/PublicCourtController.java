package com.courtbook.courtbook.court;

import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.courtbook.courtbook.admin.PagedResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/courts")
@Tag(name = "Public Courts", description = "Public court discovery endpoints")
public class PublicCourtController {

    private final CourtService courtService;

    public PublicCourtController(CourtService courtService) {
        this.courtService = courtService;
    }

    @GetMapping
    @Operation(summary = "List active courts owned by active owners with optional city and sport filters")
    public PagedResponse<PublicCourtDto> getPublicCourts(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String sport,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return courtService.getPublicCourts(city, sport, page, size);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get details of an active court owned by an active owner")
    public PublicCourtDetailDto getPublicCourt(@PathVariable UUID id) {
        return courtService.getPublicCourt(id);
    }
}
