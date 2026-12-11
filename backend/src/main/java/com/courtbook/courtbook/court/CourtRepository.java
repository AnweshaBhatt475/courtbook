package com.courtbook.courtbook.court;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.courtbook.courtbook.admin.AdminCourtDto;
import com.courtbook.courtbook.admin.OwnerCourtCount;
import com.courtbook.courtbook.user.UserStatus;

public interface CourtRepository extends JpaRepository<Court, UUID> {

    @Query("""
            SELECT new com.courtbook.courtbook.admin.OwnerCourtCount(c.owner.id, COUNT(c))
            FROM Court c
            WHERE c.owner.id IN :ownerIds
            GROUP BY c.owner.id
            """)
    List<OwnerCourtCount> countByOwnerIds(@Param("ownerIds") List<UUID> ownerIds);

    @Query("""
            SELECT new com.courtbook.courtbook.admin.AdminCourtDto(
                c.id, c.name, o.name, c.city, c.sport, c.active
            )
            FROM Court c
            JOIN c.owner o
            ORDER BY c.createdAt DESC
            """)
    Page<AdminCourtDto> findAllSummaries(Pageable pageable);

    @Query("SELECT c FROM Court c JOIN FETCH c.owner WHERE c.id = :id")
    Optional<Court> findByIdWithOwner(@Param("id") UUID id);

    Page<Court> findByOwnerIdOrderByCreatedAtDesc(UUID ownerId, Pageable pageable);

    Optional<Court> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Query("""
            SELECT new com.courtbook.courtbook.court.PublicCourtDto(
                c.id, c.name, c.sport, c.city, c.address, c.imageUrl
            )
            FROM Court c
            JOIN c.owner o
            WHERE c.active = true
              AND o.status = :ownerStatus
              AND (:city = '' OR LOWER(c.city) = :city)
              AND (:sport = '' OR LOWER(c.sport) = :sport)
            ORDER BY c.createdAt DESC
            """)
    Page<PublicCourtDto> findPublicCourts(
            @Param("ownerStatus") UserStatus ownerStatus,
            @Param("city") String city,
            @Param("sport") String sport,
            Pageable pageable);

    @Query("""
            SELECT new com.courtbook.courtbook.court.PublicCourtDetailDto(
                c.id, c.name, c.sport, c.city, c.address, c.description, c.imageUrl, o.name
            )
            FROM Court c
            JOIN c.owner o
            WHERE c.id = :id
              AND c.active = true
              AND o.status = :ownerStatus
            """)
    Optional<PublicCourtDetailDto> findPublicCourtDetailById(
            @Param("id") UUID id,
            @Param("ownerStatus") UserStatus ownerStatus);

    @Query("""
            SELECT COUNT(c) > 0
            FROM Court c
            JOIN c.owner o
            WHERE c.id = :id
              AND c.active = true
              AND o.status = :ownerStatus
            """)
    boolean isPublicCourtActive(@Param("id") UUID id, @Param("ownerStatus") UserStatus ownerStatus);

    boolean existsByNameIgnoreCaseAndOwnerId(String name, UUID ownerId);

    long countByActiveTrue();

    long countByActiveFalse();
}
