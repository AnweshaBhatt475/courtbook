package com.courtbook.courtbook.court;

import java.util.UUID;

public record PublicCourtDetailDto(
        UUID id,
        String name,
        String sport,
        String city,
        String address,
        String description,
        String imageUrl,
        String ownerName) {
}
