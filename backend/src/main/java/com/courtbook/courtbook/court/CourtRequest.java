package com.courtbook.courtbook.court;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CourtRequest(
        @NotBlank(message = "Court name is required")
        @Size(max = 150, message = "Court name must be at most 150 characters")
        String name,

        @NotBlank(message = "Sport is required")
        @Size(max = 50, message = "Sport must be at most 50 characters")
        String sport,

        @NotBlank(message = "City is required")
        @Size(max = 100, message = "City must be at most 100 characters")
        String city,

        @Size(max = 300, message = "Address must be at most 300 characters")
        String address,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description,

        @Size(max = 500, message = "Image URL must be at most 500 characters")
        String imageUrl) {
}
