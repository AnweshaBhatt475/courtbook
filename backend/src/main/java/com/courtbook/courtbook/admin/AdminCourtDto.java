package com.courtbook.courtbook.admin;

import java.util.UUID;

public record AdminCourtDto(
        UUID id,
        String name,
        String ownerName,
        String city,
        String sport,
        boolean active) {
}
