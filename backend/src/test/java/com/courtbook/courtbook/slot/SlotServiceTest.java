package com.courtbook.courtbook.slot;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SlotServiceTest {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Instant FIXED_INSTANT =
            ZonedDateTime.of(2026, 12, 8, 10, 30, 0, 0, IST).toInstant();

    @Mock
    private SlotTemplateRepository slotTemplateRepository;

    @Mock
    private CourtRepository courtRepository;

    @Mock
    private UserRepository userRepository;

    private SlotService slotService;

    @BeforeEach
    void setUp() {
        slotService = new SlotService(
                slotTemplateRepository,
                courtRepository,
                userRepository,
                Clock.fixed(FIXED_INSTANT, IST));
    }

    @Test
    void replaceSlotTemplates_validatesHourly60MinPriceAndOverlap() {
        UUID ownerId = UUID.randomUUID();
        UUID courtId = UUID.randomUUID();
        User owner = activeOwner(ownerId);
        Court court = court(courtId, owner);

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(courtRepository.findByIdAndOwnerId(courtId, ownerId)).thenReturn(Optional.of(court));

        // Not on the hour
        assertValidationFailed(ownerId, courtId, List.of(
                new SlotTemplateRequest(1, LocalTime.of(6, 30), LocalTime.of(7, 30), 50000L)));

        // Not 60 minutes
        assertValidationFailed(ownerId, courtId, List.of(
                new SlotTemplateRequest(1, LocalTime.of(6, 0), LocalTime.of(8, 0), 50000L)));

        // Price too low
        assertValidationFailed(ownerId, courtId, List.of(
                new SlotTemplateRequest(1, LocalTime.of(6, 0), LocalTime.of(7, 0), 50L)));

        // Duplicate/overlapping slot on same day
        assertValidationFailed(ownerId, courtId, List.of(
                new SlotTemplateRequest(2, LocalTime.of(7, 0), LocalTime.of(8, 0), 50000L),
                new SlotTemplateRequest(2, LocalTime.of(7, 0), LocalTime.of(8, 0), 60000L)));
    }

    @Test
    void replaceSlotTemplates_replacesWeeklySetInSingleTransaction() {
        UUID ownerId = UUID.randomUUID();
        UUID courtId = UUID.randomUUID();
        User owner = activeOwner(ownerId);
        Court court = court(courtId, owner);

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(courtRepository.findByIdAndOwnerId(courtId, ownerId)).thenReturn(Optional.of(court));
        when(slotTemplateRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<SlotTemplate> saved = inv.getArgument(0);
            for (SlotTemplate t : saved) {
                t.setId(UUID.randomUUID());
            }
            return saved;
        });

        List<SlotTemplateDto> result = slotService.replaceSlotTemplates(ownerId, courtId, List.of(
                new SlotTemplateRequest(1, LocalTime.of(7, 0), LocalTime.of(8, 0), 50000L),
                new SlotTemplateRequest(1, LocalTime.of(6, 0), LocalTime.of(7, 0), 40000L)));

        verify(slotTemplateRepository).deleteByCourtId(courtId);
        verify(slotTemplateRepository).flush();
        assertThat(result).hasSize(2);
        assertThat(result.get(0).startTime()).isEqualTo(LocalTime.of(6, 0));
        assertThat(result.get(1).startTime()).isEqualTo(LocalTime.of(7, 0));
    }

    @Test
    void replaceSlotTemplates_pendingOwner_throwsForbidden() {
        UUID ownerId = UUID.randomUUID();
        User pending = activeOwner(ownerId);
        pending.setStatus(UserStatus.PENDING);
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> slotService.replaceSlotTemplates(ownerId, UUID.randomUUID(), List.of()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(appEx.getCode()).isEqualTo("OWNER_NOT_APPROVED");
                });
    }

    @Test
    void getAvailability_marksPastAndAvailableSlotsAndValidatesDateRange() {
        UUID courtId = UUID.randomUUID();

        // Past date
        assertThatThrownBy(() -> slotService.getAvailability(courtId, "2026-12-07"))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        // More than 30 days ahead
        assertThatThrownBy(() -> slotService.getAvailability(courtId, "2027-01-08"))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        // 2026-12-08 is Tuesday (dayOfWeek = 2); fixed clock is 10:30 IST
        when(courtRepository.isPublicCourtActive(courtId, UserStatus.ACTIVE)).thenReturn(true);
        SlotTemplate morning = template(courtId, (short) 2, LocalTime.of(9, 0), LocalTime.of(10, 0), 40000L);
        SlotTemplate noon = template(courtId, (short) 2, LocalTime.of(11, 0), LocalTime.of(12, 0), 60000L);
        when(slotTemplateRepository.findByCourtIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(courtId, (short) 2))
                .thenReturn(List.of(morning, noon));

        CourtAvailabilityDto availability = slotService.getAvailability(courtId, "2026-12-08");

        assertThat(availability.date()).isEqualTo(LocalDate.of(2026, 12, 8));
        assertThat(availability.slots()).hasSize(2);
        assertThat(availability.slots().get(0).status()).isEqualTo(SlotStatus.PAST);
        assertThat(availability.slots().get(1).status()).isEqualTo(SlotStatus.AVAILABLE);
    }

    private void assertValidationFailed(UUID ownerId, UUID courtId, List<SlotTemplateRequest> requests) {
        assertThatThrownBy(() -> slotService.replaceSlotTemplates(ownerId, courtId, requests))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(appEx.getCode()).isEqualTo("VALIDATION_FAILED");
                });
    }

    private static User activeOwner(UUID id) {
        User u = new User();
        u.setId(id);
        u.setName("Vikram");
        u.setEmail("vikram@test.com");
        u.setRole(Role.OWNER);
        u.setStatus(UserStatus.ACTIVE);
        return u;
    }

    private static Court court(UUID id, User owner) {
        Court c = new Court();
        c.setId(id);
        c.setOwner(owner);
        c.setName("Arena 1");
        c.setCity("Bengaluru");
        c.setSport("Badminton");
        c.setActive(true);
        return c;
    }

    private static SlotTemplate template(UUID courtId, short day, LocalTime start, LocalTime end, long price) {
        Court c = new Court();
        c.setId(courtId);
        SlotTemplate s = new SlotTemplate();
        s.setId(UUID.randomUUID());
        s.setCourt(c);
        s.setDayOfWeek(day);
        s.setStartTime(start);
        s.setEndTime(end);
        s.setPricePaise(price);
        s.setActive(true);
        return s;
    }
}
