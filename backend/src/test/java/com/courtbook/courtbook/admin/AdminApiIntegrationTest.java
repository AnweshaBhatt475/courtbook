package com.courtbook.courtbook.admin;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.courtbook.courtbook.auth.JwtService;
import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@Transactional
class AdminApiIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourtRepository courtRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private JwtService jwtService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    private String loginAsAdmin() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "admin@courtbook.com", "password": "Admin@12345"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void adminEndpointsRequireAdminRole() throws Exception {
        mockMvc.perform(get("/api/v1/admin/stats"))
                .andExpect(status().isUnauthorized());

        User owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("temp-owner@courtbook.com");
        owner.setRole(Role.OWNER);
        String ownerToken = jwtService.createAccessToken(owner);

        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void seededDataAndAdminEndpointsWorkEndToEnd() throws Exception {
        String token = loginAsAdmin();

        long expectedTotalOwners = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.OWNER)
                .count();
        long expectedActiveOwners = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.OWNER && u.getStatus() == UserStatus.ACTIVE)
                .count();
        long expectedPendingOwners = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.OWNER && u.getStatus() == UserStatus.PENDING)
                .count();
        long expectedTotalCourts = courtRepository.count();
        long expectedActiveCourts = courtRepository.countByActiveTrue();
        long expectedTakenDownCourts = courtRepository.countByActiveFalse();

        assertThat(expectedTotalOwners).isGreaterThanOrEqualTo(10);
        assertThat(expectedTotalCourts).isGreaterThanOrEqualTo(10);

        // Stats reflect seeded demo data (plus any manually added dev records)
        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalOwners").value(expectedTotalOwners))
                .andExpect(jsonPath("$.activeOwners").value(expectedActiveOwners))
                .andExpect(jsonPath("$.pendingOwners").value(expectedPendingOwners))
                .andExpect(jsonPath("$.totalCourts").value(expectedTotalCourts))
                .andExpect(jsonPath("$.activeCourts").value(expectedActiveCourts))
                .andExpect(jsonPath("$.takenDownCourts").value(expectedTakenDownCourts))
                .andExpect(jsonPath("$.totalBookings").value(0))
                .andExpect(jsonPath("$.totalRevenue").value(0));

        // Search owners case-insensitively with empty status param
        mockMvc.perform(get("/api/v1/admin/owners")
                        .param("status", "")
                        .param("search", "ROHAN")
                        .param("page", "0")
                        .param("size", "10")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].email").value("rohan.sharma@arenaone.in"))
                .andExpect(jsonPath("$.items[0].courtsCount").value(1))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.totalPages").value(1));

        // Approve a PENDING owner and verify audit log + 409 on invalid transition
        User pendingOwner = userRepository.findByEmailIgnoreCase("rohan.sharma@arenaone.in").orElseThrow();
        pendingOwner.setStatus(UserStatus.PENDING);
        userRepository.saveAndFlush(pendingOwner);
        long initialAuditCount = auditLogRepository.count();

        mockMvc.perform(patch("/api/v1/admin/owners/{id}/status", pendingOwner.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "ACTIVE", "reason": "Documents verified"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        assertThat(auditLogRepository.count()).isEqualTo(initialAuditCount + 1);

        // ACTIVE -> REJECTED is invalid -> 409 INVALID_STATUS_CHANGE
        mockMvc.perform(patch("/api/v1/admin/owners/{id}/status", pendingOwner.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "REJECTED", "reason": "Invalid"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATUS_CHANGE"));

        // Non-OWNER returns 404
        User admin = userRepository.findByEmailIgnoreCase("admin@courtbook.com").orElseThrow();
        mockMvc.perform(patch("/api/v1/admin/owners/{id}/status", admin.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "BLOCKED"}
                                """))
                .andExpect(status().isNotFound());

        // Courts list + toggle active + audit log
        mockMvc.perform(get("/api/v1/admin/courts")
                        .param("page", "0")
                        .param("size", "5")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(5))
                .andExpect(jsonPath("$.totalItems").value(expectedTotalCourts))
                .andExpect(jsonPath("$.totalPages").value((int) Math.ceil(expectedTotalCourts / 5.0)));

        Court court = courtRepository.findAll().stream().filter(Court::isActive).findFirst().orElseThrow();
        mockMvc.perform(patch("/api/v1/admin/courts/{id}/active", court.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"active": false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        assertThat(auditLogRepository.count()).isEqualTo(initialAuditCount + 2);
    }

    @Test
    void corsAllowsFrontendOrigin() throws Exception {
        mockMvc.perform(options("/api/v1/admin/owners")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "Authorization, Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }
}
