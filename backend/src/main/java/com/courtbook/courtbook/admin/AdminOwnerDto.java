package com.courtbook.courtbook.admin;

import java.time.Instant;
import java.util.UUID;

import com.courtbook.courtbook.user.UserStatus;

public record AdminOwnerDto(
        UUID id,
        String name,
        String email,
        String phone,
        UserStatus status,
        long courtsCount,
        Instant createdAt) {
}
