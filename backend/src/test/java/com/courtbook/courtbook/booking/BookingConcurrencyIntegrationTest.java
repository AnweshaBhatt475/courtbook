package com.courtbook.courtbook.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.slot.SlotTemplate;
import com.courtbook.courtbook.slot.SlotTemplateRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "app.seed-demo-data=false",
        "spring.datasource.hikari.maximum-pool-size=30"
})
@Testcontainers
class BookingConcurrencyIntegrationTest {

    static {
        java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
    }

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @Container
    static final PostgreSQLContainer postgres = new PostgreSQLContainer(
            DockerImageName.parse("postgres:16-alpine"))
            .withDatabaseName("courtbook")
            .withUsername("courtbook")
            .withPassword("courtbook");

    @Container
    static final GenericContainer<?> redis = new GenericContainer<>(
            DockerImageName.parse("redis:7-alpine"))
            .withExposedPorts(6379);

    @DynamicPropertySource
    static void registerContainerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", () -> redis.getMappedPort(6379));
    }

    @Autowired
    private BookingService bookingService;

    @Autowired
    private BookingExpiryJob bookingExpiryJob;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private SlotTemplateRepository slotTemplateRepository;

    @Autowired
    private CourtRepository courtRepository;

    @Autowired
    private UserRepository userRepository;

    private Court testCourt;
    private LocalDate tomorrow;
    private final LocalTime slotStart = LocalTime.of(18, 0);

    @BeforeEach
    void setUpCourtAndTemplate() {
        bookingRepository.deleteAll();
        slotTemplateRepository.deleteAll();
        courtRepository.deleteAll();

        User owner = new User();
        owner.setName("Test Owner");
        owner.setEmail("owner-" + UUID.randomUUID() + "@test.com");
        owner.setPasswordHash("$2a$10$dummyhash");
        owner.setRole(Role.OWNER);
        owner.setStatus(UserStatus.ACTIVE);
        owner = userRepository.save(owner);

        Court court = new Court();
        court.setOwner(owner);
        court.setName("Test Arena");
        court.setSport("Badminton");
        court.setCity("Bengaluru");
        court.setActive(true);
        testCourt = courtRepository.save(court);

        tomorrow = LocalDate.now(IST).plusDays(1);
        SlotTemplate template = new SlotTemplate();
        template.setCourt(testCourt);
        template.setDayOfWeek((short) tomorrow.getDayOfWeek().getValue());
        template.setStartTime(slotStart);
        template.setEndTime(slotStart.plusHours(1));
        template.setPricePaise(50_000L);
        template.setActive(true);
        slotTemplateRepository.save(template);
    }

    @Test
    void twentyThreadsHoldSameSlot_onlyOneSucceedsAndOthersGetConflict() throws InterruptedException {
        int threads = 20;
        List<User> customers = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            customers.add(createCustomer("concurrent-" + i));
        }

        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch readyLatch = new CountDownLatch(threads);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(threads);

        AtomicInteger successes = new AtomicInteger();
        AtomicInteger conflicts = new AtomicInteger();
        List<Throwable> unexpectedErrors = new ArrayList<>();

        HoldBookingRequest request = new HoldBookingRequest(testCourt.getId(), tomorrow, slotStart);

        for (User customer : customers) {
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    startLatch.await();
                    bookingService.holdSlot(customer.getId(), UUID.randomUUID().toString(), request);
                    successes.incrementAndGet();
                } catch (AppException ex) {
                    if (ex.getStatus() == HttpStatus.CONFLICT) {
                        conflicts.incrementAndGet();
                    } else {
                        synchronized (unexpectedErrors) {
                            unexpectedErrors.add(ex);
                        }
                    }
                } catch (Throwable t) {
                    synchronized (unexpectedErrors) {
                        unexpectedErrors.add(t);
                    }
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        readyLatch.await();
        startLatch.countDown();
        doneLatch.await();
        executor.shutdown();

        assertThat(unexpectedErrors).isEmpty();
        assertThat(successes.get()).isEqualTo(1);
        assertThat(conflicts.get()).isEqualTo(19);
        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    @Test
    void repeatedIdempotencyKey_returnsSameBooking() {
        User customer = createCustomer("idempotent");
        HoldBookingRequest request = new HoldBookingRequest(testCourt.getId(), tomorrow, slotStart);
        String key = "idem-" + UUID.randomUUID();

        BookingService.HoldResult first = bookingService.holdSlot(customer.getId(), key, request);
        BookingService.HoldResult second = bookingService.holdSlot(customer.getId(), key, request);

        assertThat(first.created()).isTrue();
        assertThat(second.created()).isFalse();
        assertThat(second.booking().id()).isEqualTo(first.booking().id());
        assertThat(second.booking().bookingRef()).isEqualTo(first.booking().bookingRef());
        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    @Test
    void expiryJob_expiresOverdueHoldSoSlotCanBeHeldAgain() {
        User customerA = createCustomer("customer-a");
        User customerB = createCustomer("customer-b");
        HoldBookingRequest request = new HoldBookingRequest(testCourt.getId(), tomorrow, slotStart);

        BookingService.HoldResult held = bookingService.holdSlot(customerA.getId(), "hold-a", request);

        Booking saved = bookingRepository.findById(held.booking().id()).orElseThrow();
        saved.setHoldExpiresAt(Instant.now().minusSeconds(60));
        bookingRepository.saveAndFlush(saved);

        bookingExpiryJob.expireOverdueHolds();

        Booking expired = bookingRepository.findById(held.booking().id()).orElseThrow();
        assertThat(expired.getStatus()).isEqualTo(BookingStatus.EXPIRED);

        BookingService.HoldResult reheld = bookingService.holdSlot(customerB.getId(), "hold-b", request);
        assertThat(reheld.created()).isTrue();
        assertThat(reheld.booking().status()).isEqualTo(BookingStatus.HELD);
    }

    private User createCustomer(String prefix) {
        User u = new User();
        u.setName("Customer " + prefix);
        u.setEmail(prefix + "-" + UUID.randomUUID() + "@test.com");
        u.setPasswordHash("$2a$10$dummyhash");
        u.setRole(Role.CUSTOMER);
        u.setStatus(UserStatus.ACTIVE);
        return userRepository.save(u);
    }
}
