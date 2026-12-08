package com.courtbook.courtbook.admin;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserStatus;

@Service
public class AdminService {

    private final AdminOwnerRepository ownerRepository;
    private final CourtRepository courtRepository;
    private final AuditLogRepository auditLogRepository;

    public AdminService(AdminOwnerRepository ownerRepository,
                        CourtRepository courtRepository,
                        AuditLogRepository auditLogRepository) {
        this.ownerRepository = ownerRepository;
        this.courtRepository = courtRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminOwnerDto> getOwners(UserStatus status, String search, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100));
        String pattern = (search == null || search.isBlank())
                ? ""
                : "%" + search.trim().toLowerCase() + "%";

        Page<User> ownersPage = status != null
                ? ownerRepository.findOwnersByStatus(Role.OWNER, status, pattern, pageable)
                : ownerRepository.findOwners(Role.OWNER, pattern, pageable);

        List<UUID> ownerIds = ownersPage.getContent().stream()
                .map(User::getId)
                .toList();

        Map<UUID, Long> courtsCountMap = ownerIds.isEmpty()
                ? Map.of()
                : courtRepository.countByOwnerIds(ownerIds).stream()
                        .collect(Collectors.toMap(OwnerCourtCount::ownerId, OwnerCourtCount::count));

        Page<AdminOwnerDto> dtoPage = ownersPage.map(owner -> new AdminOwnerDto(
                owner.getId(),
                owner.getName(),
                owner.getEmail(),
                owner.getPhone(),
                owner.getStatus(),
                courtsCountMap.getOrDefault(owner.getId(), 0L),
                owner.getCreatedAt()));

        return PagedResponse.from(dtoPage);
    }

    @Transactional
    public AdminOwnerDto updateOwnerStatus(UUID ownerId, UpdateOwnerStatusRequest request, UUID adminId) {
        User owner = ownerRepository.findById(ownerId)
                .filter(user -> user.getRole() == Role.OWNER)
                .orElseThrow(() -> AppException.notFound("Owner not found"));

        UserStatus current = owner.getStatus();
        UserStatus next = request.status();

        if (!isAllowedTransition(current, next)) {
            throw AppException.conflict(
                    "INVALID_STATUS_CHANGE",
                    "Cannot change owner status from " + current + " to " + next);
        }

        owner.setStatus(next);
        ownerRepository.save(owner);

        String details = current + " -> " + next;
        if (request.reason() != null && !request.reason().isBlank()) {
            details += ": " + request.reason().trim();
        }

        AuditLog log = new AuditLog();
        log.setAdminId(adminId);
        log.setAction("OWNER_STATUS_" + next.name());
        log.setTargetType("OWNER");
        log.setTargetId(owner.getId());
        log.setDetails(details);
        auditLogRepository.save(log);

        long courtsCount = courtRepository.countByOwnerIds(List.of(owner.getId())).stream()
                .mapToLong(OwnerCourtCount::count)
                .findFirst()
                .orElse(0L);

        return new AdminOwnerDto(
                owner.getId(),
                owner.getName(),
                owner.getEmail(),
                owner.getPhone(),
                owner.getStatus(),
                courtsCount,
                owner.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminCourtDto> getCourts(int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100));
        return PagedResponse.from(courtRepository.findAllSummaries(pageable));
    }

    @Transactional
    public AdminCourtDto updateCourtActive(UUID courtId, UpdateCourtActiveRequest request, UUID adminId) {
        Court court = courtRepository.findByIdWithOwner(courtId)
                .orElseThrow(() -> AppException.notFound("Court not found"));

        boolean nextActive = request.active();
        court.setActive(nextActive);
        courtRepository.save(court);

        AuditLog log = new AuditLog();
        log.setAdminId(adminId);
        log.setAction(nextActive ? "COURT_RESTORED" : "COURT_TAKEN_DOWN");
        log.setTargetType("COURT");
        log.setTargetId(court.getId());
        log.setDetails("active=" + nextActive);
        auditLogRepository.save(log);

        return new AdminCourtDto(
                court.getId(),
                court.getName(),
                court.getOwner().getName(),
                court.getCity(),
                court.getSport(),
                court.isActive());
    }

    @Transactional(readOnly = true)
    public AdminStatsDto getStats() {
        long totalOwners = ownerRepository.countByRole(Role.OWNER);
        long activeOwners = ownerRepository.countByRoleAndStatus(Role.OWNER, UserStatus.ACTIVE);
        long pendingOwners = ownerRepository.countByRoleAndStatus(Role.OWNER, UserStatus.PENDING);
        long totalCourts = courtRepository.count();
        long activeCourts = courtRepository.countByActiveTrue();
        long takenDownCourts = courtRepository.countByActiveFalse();

        return new AdminStatsDto(
                totalOwners,
                activeOwners,
                pendingOwners,
                totalCourts,
                activeCourts,
                takenDownCourts,
                0L,
                0L);
    }

    private static boolean isAllowedTransition(UserStatus current, UserStatus next) {
        return switch (current) {
            case PENDING -> next == UserStatus.ACTIVE || next == UserStatus.REJECTED;
            case ACTIVE -> next == UserStatus.BLOCKED;
            case BLOCKED -> next == UserStatus.ACTIVE;
            case REJECTED -> false;
        };
    }
}
