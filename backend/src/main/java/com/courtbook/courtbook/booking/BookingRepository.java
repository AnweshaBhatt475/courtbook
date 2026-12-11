package com.courtbook.courtbook.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.court
            JOIN FETCH b.user
            WHERE b.user.id = :userId
              AND b.idempotencyKey = :idempotencyKey
            """)
    Optional<Booking> findByUserIdAndIdempotencyKeyWithCourt(
            @Param("userId") UUID userId,
            @Param("idempotencyKey") String idempotencyKey);

    @Query("""
            SELECT new com.courtbook.courtbook.booking.BookingDto(
                b.id, b.bookingRef, u.id, c.id, c.name,
                b.slotDate, b.startTime, b.endTime,
                b.amountPaise, b.status, b.holdExpiresAt, b.createdAt
            )
            FROM Booking b
            JOIN b.user u
            JOIN b.court c
            WHERE u.id = :userId
            ORDER BY b.createdAt DESC
            """)
    Page<BookingDto> findSummariesByUserId(@Param("userId") UUID userId, Pageable pageable);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.court
            JOIN FETCH b.user
            WHERE b.id = :id
              AND b.user.id = :userId
            """)
    Optional<Booking> findByIdAndUserIdWithCourt(@Param("id") UUID id, @Param("userId") UUID userId);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.court
            JOIN FETCH b.user
            WHERE b.status = :status
              AND b.holdExpiresAt IS NOT NULL
              AND b.holdExpiresAt < :now
            """)
    List<Booking> findExpiredHolds(@Param("status") BookingStatus status, @Param("now") Instant now);

    @Query("""
            SELECT new com.courtbook.courtbook.booking.SlotBookingStatus(b.startTime, b.status)
            FROM Booking b
            WHERE b.court.id = :courtId
              AND b.slotDate = :slotDate
              AND b.status IN :statuses
            """)
    List<SlotBookingStatus> findActiveSlotBookings(
            @Param("courtId") UUID courtId,
            @Param("slotDate") LocalDate slotDate,
            @Param("statuses") Collection<BookingStatus> statuses);
}
