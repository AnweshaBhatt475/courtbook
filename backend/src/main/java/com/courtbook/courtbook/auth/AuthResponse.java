package com.courtbook.courtbook.auth;

import java.util.UUID;

import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.UserStatus;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        UserInfo user) {

    public record UserInfo(UUID id, String name, String email, Role role, UserStatus status) {
    }
}