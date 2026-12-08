package com.courtbook.courtbook.admin;

import jakarta.validation.constraints.NotNull;

public record UpdateCourtActiveRequest(
        @NotNull(message = "Active flag is required") Boolean active) {
}
