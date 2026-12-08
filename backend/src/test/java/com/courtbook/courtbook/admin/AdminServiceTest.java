package com.courtbook.courtbook.admin;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock
    private AdminOwnerRepository ownerRepository;

    @Mock
    private CourtRepository courtRepository;

    @Mock
    private AuditLogRepository auditLogRepository;

    private AdminService adminService;

    @BeforeEach
    void setUp() {
        adminService = new AdminService(ownerRepository, courtRepository, auditLogRepository);
    }

    @Test
    void getOwners_fetchesCountsInSingleBatchQuery() {
        User owner1 = buildUser(UUID.randomUUID(), "Rohan", "rohan@test.com", Role.OWNER, UserStatus.PENDING);
        User owner2 = buildUser(UUID.randomUUID(), "Meera", "meera@test.com", Role.OWNER, UserStatus.PENDING);

        when(ownerRepository.findOwnersByStatus(eq(Role.OWNER), eq(UserStatus.PENDING), eq("%ro%"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(owner1, owner2)));
        when(courtRepository.countByOwnerIds(List.of(owner1.getId(), owner2.getId())))
                .thenReturn(List.of(new OwnerCourtCount(owner1.getId(), 3L)));

        PagedResponse<AdminOwnerDto> response = adminService.getOwners(UserStatus.PENDING, " RO ", 0, 10);

        assertThat(response.items()).hasSize(2);
        assertThat(response.items().get(0).courtsCount()).isEqualTo(3L);
        assertThat(response.items().get(1).courtsCount()).isEqualTo(0L);
        assertThat(response.totalItems()).isEqualTo(2L);
        verify(courtRepository).countByOwnerIds(List.of(owner1.getId(), owner2.getId()));
    }

    @Test
    void updateOwnerStatus_pendingToActive_updatesStatusAndWritesAuditLog() {
        UUID adminId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        User owner = buildUser(ownerId, "Rohan", "rohan@test.com", Role.OWNER, UserStatus.PENDING);

        when(ownerRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(ownerRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courtRepository.countByOwnerIds(List.of(ownerId))).thenReturn(List.of());

        AdminOwnerDto result = adminService.updateOwnerStatus(
                ownerId, new UpdateOwnerStatusRequest(UserStatus.ACTIVE, "Verified KYC"), adminId);

        assertThat(result.status()).isEqualTo(UserStatus.ACTIVE);

        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        AuditLog savedLog = logCaptor.getValue();
        assertThat(savedLog.getAdminId()).isEqualTo(adminId);
        assertThat(savedLog.getAction()).isEqualTo("OWNER_STATUS_ACTIVE");
        assertThat(savedLog.getTargetType()).isEqualTo("OWNER");
        assertThat(savedLog.getTargetId()).isEqualTo(ownerId);
        assertThat(savedLog.getDetails()).contains("PENDING -> ACTIVE: Verified KYC");
    }

    @Test
    void updateOwnerStatus_invalidTransition_throwsConflict() {
        UUID ownerId = UUID.randomUUID();
        User owner = buildUser(ownerId, "Vikram", "vikram@test.com", Role.OWNER, UserStatus.ACTIVE);
        when(ownerRepository.findById(ownerId)).thenReturn(Optional.of(owner));

        assertThatThrownBy(() -> adminService.updateOwnerStatus(
                ownerId, new UpdateOwnerStatusRequest(UserStatus.REJECTED, null), UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(appEx.getCode()).isEqualTo("INVALID_STATUS_CHANGE");
                });
    }

    @Test
    void updateOwnerStatus_nonOwnerUser_throwsNotFound() {
        UUID customerId = UUID.randomUUID();
        User customer = buildUser(customerId, "Cust", "cust@test.com", Role.CUSTOMER, UserStatus.ACTIVE);
        when(ownerRepository.findById(customerId)).thenReturn(Optional.of(customer));

        assertThatThrownBy(() -> adminService.updateOwnerStatus(
                customerId, new UpdateOwnerStatusRequest(UserStatus.BLOCKED, null), UUID.randomUUID()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void updateCourtActive_togglesFlagAndWritesAuditLog() {
        UUID adminId = UUID.randomUUID();
        UUID courtId = UUID.randomUUID();
        User owner = buildUser(UUID.randomUUID(), "Vikram", "vikram@test.com", Role.OWNER, UserStatus.ACTIVE);

        Court court = new Court();
        court.setId(courtId);
        court.setOwner(owner);
        court.setName("Arena A");
        court.setCity("Pune");
        court.setSport("Badminton");
        court.setActive(true);

        when(courtRepository.findByIdWithOwner(courtId)).thenReturn(Optional.of(court));
        when(courtRepository.save(any(Court.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminCourtDto dto = adminService.updateCourtActive(courtId, new UpdateCourtActiveRequest(false), adminId);

        assertThat(dto.active()).isFalse();
        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        assertThat(logCaptor.getValue().getAction()).isEqualTo("COURT_TAKEN_DOWN");
        assertThat(logCaptor.getValue().getTargetType()).isEqualTo("COURT");
        assertThat(logCaptor.getValue().getTargetId()).isEqualTo(courtId);
    }

    private static User buildUser(UUID id, String name, String email, Role role, UserStatus status) {
        User u = new User();
        u.setId(id);
        u.setName(name);
        u.setEmail(email);
        u.setRole(role);
        u.setStatus(status);
        u.setCreatedAt(Instant.now());
        return u;
    }
}
