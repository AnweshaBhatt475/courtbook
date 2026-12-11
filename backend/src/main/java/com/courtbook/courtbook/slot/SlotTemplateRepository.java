package com.courtbook.courtbook.slot;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SlotTemplateRepository extends JpaRepository<SlotTemplate, UUID> {

    List<SlotTemplate> findByCourtIdOrderByDayOfWeekAscStartTimeAsc(UUID courtId);

    List<SlotTemplate> findByCourtIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(UUID courtId, short dayOfWeek);

    Optional<SlotTemplate> findByCourtIdAndDayOfWeekAndStartTimeAndActiveTrue(
            UUID courtId,
            short dayOfWeek,
            LocalTime startTime);

    @Modifying
    @Query("DELETE FROM SlotTemplate s WHERE s.court.id = :courtId")
    void deleteByCourtId(@Param("courtId") UUID courtId);
}
