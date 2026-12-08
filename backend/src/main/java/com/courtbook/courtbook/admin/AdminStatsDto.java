package com.courtbook.courtbook.admin;

public record AdminStatsDto(
        long totalOwners,
        long activeOwners,
        long pendingOwners,
        long totalCourts,
        long activeCourts,
        long takenDownCourts,
        long totalBookings,
        long totalRevenue) {
}
