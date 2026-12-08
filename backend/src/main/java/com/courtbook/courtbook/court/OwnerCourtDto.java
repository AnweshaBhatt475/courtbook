package com.courtbook.courtbook.court;

import java.time.Instant;
import java.util.UUID;

public record OwnerCourtDto(
        UUID id,
        String name,
        String sport,
        String city,
        String address,
        String description,
        String imageUrl,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {

    public static OwnerCourtDto from(Court court) {
        return new OwnerCourtDto(
                court.getId(),
                court.getName(),
                court.getSport(),
                court.getCity(),
                court.getAddress(),
                court.getDescription(),
                court.getImageUrl(),
                court.isActive(),
                court.getCreatedAt(),
                court.getUpdatedAt());
    }
}
