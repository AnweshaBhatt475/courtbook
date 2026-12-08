package com.courtbook.courtbook.auth;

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
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GoogleAuthServiceTest {

    private static final String CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private JwtDecoder googleJwtDecoder;

    private GoogleAuthService googleAuthService;

    @BeforeEach
    void setUp() {
        googleAuthService = new GoogleAuthService(
                userRepository,
                passwordEncoder,
                jwtService,
                CLIENT_ID,
                googleJwtDecoder);
    }

    @Test
    void invalidToken_throwsUnauthorized() {
        when(googleJwtDecoder.decode("bad-token")).thenThrow(new JwtException("bad"));

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("bad-token", null)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(appEx.getCode()).isEqualTo("INVALID_GOOGLE_TOKEN");
                });
    }

    @Test
    void wrongAudienceOrUnverifiedEmail_throwsUnauthorized() {
        Jwt wrongAud = buildGoogleJwt("https://accounts.google.com", "other-client", true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("wrong-aud")).thenReturn(wrongAud);

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("wrong-aud", Role.CUSTOMER)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getCode()).isEqualTo("INVALID_GOOGLE_TOKEN"));

        Jwt unverified = buildGoogleJwt("accounts.google.com", CLIENT_ID, false, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("unverified")).thenReturn(unverified);

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("unverified", Role.CUSTOMER)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getCode()).isEqualTo("INVALID_GOOGLE_TOKEN"));
    }

    @Test
    void existingAdmin_throwsForbidden() {
        Jwt jwt = buildGoogleJwt("https://accounts.google.com", CLIENT_ID, true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("tok")).thenReturn(jwt);

        User admin = buildUser(Role.ADMIN, UserStatus.ACTIVE);
        when(userRepository.findByEmailIgnoreCase("user@gmail.com")).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("tok", null)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(appEx.getCode()).isEqualTo("GOOGLE_NOT_ALLOWED_FOR_ADMIN");
                });
    }

    @Test
    void existingBlockedOrRejected_throwsForbidden() {
        Jwt jwt = buildGoogleJwt("accounts.google.com", CLIENT_ID, true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("tok")).thenReturn(jwt);

        when(userRepository.findByEmailIgnoreCase("user@gmail.com"))
                .thenReturn(Optional.of(buildUser(Role.OWNER, UserStatus.BLOCKED)));

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("tok", null)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getCode()).isEqualTo("ACCOUNT_BLOCKED"));

        when(userRepository.findByEmailIgnoreCase("user@gmail.com"))
                .thenReturn(Optional.of(buildUser(Role.OWNER, UserStatus.REJECTED)));

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("tok", null)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getCode()).isEqualTo("ACCOUNT_REJECTED"));
    }

    @Test
    void existingCustomer_ignoresRequestRoleAndLogsIn() {
        Jwt jwt = buildGoogleJwt("https://accounts.google.com", CLIENT_ID, true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("tok")).thenReturn(jwt);

        User customer = buildUser(Role.CUSTOMER, UserStatus.ACTIVE);
        when(userRepository.findByEmailIgnoreCase("user@gmail.com")).thenReturn(Optional.of(customer));
        when(jwtService.createAccessToken(customer)).thenReturn("jwt-token");
        when(jwtService.accessTokenSeconds()).thenReturn(900L);

        GoogleAuthService.GoogleAuthResult result = googleAuthService.authenticate(
                new GoogleLoginRequest("tok", Role.OWNER));

        assertThat(result.created()).isFalse();
        assertThat(result.response().accessToken()).isEqualTo("jwt-token");
        assertThat(result.response().user().role()).isEqualTo(Role.CUSTOMER);
    }

    @Test
    void newUserWithoutRole_throwsRoleRequiredConflict() {
        Jwt jwt = buildGoogleJwt("https://accounts.google.com", CLIENT_ID, true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("tok")).thenReturn(jwt);
        when(userRepository.findByEmailIgnoreCase("user@gmail.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> googleAuthService.authenticate(new GoogleLoginRequest("tok", null)))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(appEx.getCode()).isEqualTo("ROLE_REQUIRED");
                    assertThat(appEx.getMessage()).isEqualTo("Choose Customer or Owner to continue");
                });
    }

    @Test
    void newOwnerAndCustomer_createdWithExpectedStatusAndRandomHash() {
        Jwt jwt = buildGoogleJwt("https://accounts.google.com", CLIENT_ID, true, Instant.now().plusSeconds(300));
        when(googleJwtDecoder.decode("tok")).thenReturn(jwt);
        when(userRepository.findByEmailIgnoreCase("user@gmail.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(jwtService.createAccessToken(any(User.class))).thenReturn("new-jwt");
        when(jwtService.accessTokenSeconds()).thenReturn(900L);

        GoogleAuthService.GoogleAuthResult ownerResult = googleAuthService.authenticate(
                new GoogleLoginRequest("tok", Role.OWNER));

        assertThat(ownerResult.created()).isTrue();
        assertThat(ownerResult.response().user().role()).isEqualTo(Role.OWNER);
        assertThat(ownerResult.response().user().status()).isEqualTo(UserStatus.PENDING);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getPasswordHash()).isEqualTo("$2a$10$hashed");

        GoogleAuthService.GoogleAuthResult customerResult = googleAuthService.authenticate(
                new GoogleLoginRequest("tok", Role.CUSTOMER));

        assertThat(customerResult.created()).isTrue();
        assertThat(customerResult.response().user().role()).isEqualTo(Role.CUSTOMER);
        assertThat(customerResult.response().user().status()).isEqualTo(UserStatus.ACTIVE);
    }

    private static Jwt buildGoogleJwt(String issuer, String audience, boolean emailVerified, Instant expiresAt) {
        return Jwt.withTokenValue("google-id-token")
                .header("alg", "RS256")
                .claim("iss", issuer)
                .claim("aud", List.of(audience))
                .claim("email", "User@gmail.com")
                .claim("name", "Test User")
                .claim("picture", "https://example.com/photo.jpg")
                .claim("email_verified", emailVerified)
                .issuedAt(Instant.now().minusSeconds(60))
                .expiresAt(expiresAt)
                .build();
    }

    private static User buildUser(Role role, UserStatus status) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setName("Test User");
        u.setEmail("user@gmail.com");
        u.setRole(role);
        u.setStatus(status);
        return u;
    }
}
