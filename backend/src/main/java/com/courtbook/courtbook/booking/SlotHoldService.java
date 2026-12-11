package com.courtbook.courtbook.booking;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public interface SlotHoldService {

    boolean tryHold(UUID courtId, LocalDate date, LocalTime startTime, UUID userId);

    void release(UUID courtId, LocalDate date, LocalTime startTime, UUID userId);

    Duration getHoldDuration();
}
