package com.courtbook.courtbook.booking;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.courtbook.courtbook.common.AppException;

@Service
public class RedisSlotHoldService implements SlotHoldService {

    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final DefaultRedisScript<Long> RELEASE_IF_OWNER_SCRIPT = new DefaultRedisScript<>(
            """
            if redis.call('get', KEYS[1]) == ARGV[1] then
                return redis.call('del', KEYS[1])
            else
                return 0
            end
            """,
            Long.class);

    private final StringRedisTemplate redisTemplate;
    private final long holdMinutes;

    public RedisSlotHoldService(
            StringRedisTemplate redisTemplate,
            @Value("${app.booking.hold-minutes:10}") long holdMinutes) {
        this.redisTemplate = redisTemplate;
        this.holdMinutes = holdMinutes;
    }

    @Override
    public boolean tryHold(UUID courtId, LocalDate date, LocalTime startTime, UUID userId) {
        String key = buildKey(courtId, date, startTime);
        try {
            Boolean acquired = redisTemplate.opsForValue().setIfAbsent(
                    key,
                    userId.toString(),
                    getHoldDuration());
            return Boolean.TRUE.equals(acquired);
        } catch (DataAccessException ex) {
            throw serviceUnavailable();
        }
    }

    @Override
    public void release(UUID courtId, LocalDate date, LocalTime startTime, UUID userId) {
        String key = buildKey(courtId, date, startTime);
        try {
            redisTemplate.execute(
                    RELEASE_IF_OWNER_SCRIPT,
                    List.of(key),
                    userId.toString());
        } catch (DataAccessException ex) {
            throw serviceUnavailable();
        }
    }

    @Override
    public Duration getHoldDuration() {
        return Duration.ofMinutes(Math.max(1, holdMinutes));
    }

    private static String buildKey(UUID courtId, LocalDate date, LocalTime startTime) {
        return "hold:" + courtId + ":" + date + ":" + startTime.format(TIME_FORMATTER);
    }

    private static AppException serviceUnavailable() {
        return new AppException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "SERVICE_UNAVAILABLE",
                "Booking hold service is temporarily unavailable");
    }
}
