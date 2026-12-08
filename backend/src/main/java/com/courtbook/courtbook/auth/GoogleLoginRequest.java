package com.courtbook.courtbook.auth;

import com.courtbook.courtbook.user.Role;

import jakarta.validation.constraints.NotBlank;

public record GoogleLoginRequest(
        @NotBlank(message = "Google ID token is required") String idToken,
        Role role) {
}
