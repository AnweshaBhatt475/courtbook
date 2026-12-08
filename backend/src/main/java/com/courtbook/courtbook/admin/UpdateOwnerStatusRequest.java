package com.courtbook.courtbook.admin;

import com.courtbook.courtbook.user.UserStatus;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateOwnerStatusRequest(
        @NotNull(message = "Status is required") UserStatus status,
        @Size(max = 500, message = "Reason must be at most 500 characters") String reason) {
}
