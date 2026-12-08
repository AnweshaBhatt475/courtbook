package com.courtbook.courtbook.auth;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

@Service
public class GoogleAuthService {

    private static final String GOOGLE_JWK_SET_URI = "https://www.googleapis.com/oauth2/v3/certs";

    public record GoogleAuthResult(AuthResponse response, boolean created) {
    }

    private record GoogleUserClaims(String email, String name, String picture) {
    }

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String googleClientId;
    private final JwtDecoder googleJwtDecoder;

    @Autowired
    public GoogleAuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${app.google.client-id}") String googleClientId) {
        this(
                userRepository,
                passwordEncoder,
                jwtService,
                googleClientId,
                NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWK_SET_URI).build());
    }

    GoogleAuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            String googleClientId,
            JwtDecoder googleJwtDecoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleClientId = googleClientId;
        this.googleJwtDecoder = googleJwtDecoder;
    }

    @Transactional
    public GoogleAuthResult authenticate(GoogleLoginRequest request) {
        if (request.role() != null && request.role() != Role.OWNER && request.role() != Role.CUSTOMER) {
            throw AppException.badRequest("Allowed roles are OWNER and CUSTOMER");
        }

        GoogleUserClaims claims = verifyAndExtract(request.idToken());
        User existing = userRepository.findByEmailIgnoreCase(claims.email()).orElse(null);

        if (existing != null) {
            if (existing.getRole() == Role.ADMIN) {
                throw new AppException(
                        HttpStatus.FORBIDDEN,
                        "GOOGLE_NOT_ALLOWED_FOR_ADMIN",
                        "Google sign-in is not allowed for admin accounts");
            }
            if (existing.getStatus() == UserStatus.BLOCKED) {
                throw new AppException(HttpStatus.FORBIDDEN, "ACCOUNT_BLOCKED", "Your account has been blocked");
            }
            if (existing.getStatus() == UserStatus.REJECTED) {
                throw new AppException(HttpStatus.FORBIDDEN, "ACCOUNT_REJECTED", "Your application was rejected");
            }
            return new GoogleAuthResult(toAuthResponse(existing), false);
        }

        if (request.role() == null) {
            throw AppException.conflict("ROLE_REQUIRED", "Choose Customer or Owner to continue");
        }

        User user = new User();
        user.setName(claims.name());
        user.setEmail(claims.email());
        user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.setRole(request.role());
        user.setStatus(request.role() == Role.OWNER ? UserStatus.PENDING : UserStatus.ACTIVE);

        User saved = userRepository.save(user);
        return new GoogleAuthResult(toAuthResponse(saved), true);
    }

    private GoogleUserClaims verifyAndExtract(String idToken) {
        if (idToken == null || idToken.isBlank() || googleClientId == null || googleClientId.isBlank()) {
            throw invalidGoogleToken();
        }

        final Jwt jwt;
        try {
            jwt = googleJwtDecoder.decode(idToken);
        } catch (JwtException | IllegalArgumentException ex) {
            throw invalidGoogleToken();
        }

        String issuer = jwt.getClaimAsString("iss");
        if (!"accounts.google.com".equals(issuer) && !"https://accounts.google.com".equals(issuer)) {
            throw invalidGoogleToken();
        }

        List<String> audience = jwt.getAudience();
        if (audience == null || !audience.contains(googleClientId)) {
            throw invalidGoogleToken();
        }

        Instant expiresAt = jwt.getExpiresAt();
        if (expiresAt == null || !expiresAt.isAfter(Instant.now())) {
            throw invalidGoogleToken();
        }

        if (!Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified"))) {
            throw invalidGoogleToken();
        }

        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            throw invalidGoogleToken();
        }

        String name = jwt.getClaimAsString("name");
        String picture = jwt.getClaimAsString("picture");

        return new GoogleUserClaims(
                email.trim().toLowerCase(),
                resolveName(name, email),
                picture);
    }

    private AuthResponse toAuthResponse(User user) {
        return new AuthResponse(
                jwtService.createAccessToken(user),
                "Bearer",
                jwtService.accessTokenSeconds(),
                new AuthResponse.UserInfo(
                        user.getId(),
                        user.getName(),
                        user.getEmail(),
                        user.getRole(),
                        user.getStatus()));
    }

    private static String resolveName(String name, String email) {
        String candidate = (name != null && !name.isBlank())
                ? name.trim()
                : email.substring(0, email.indexOf('@'));
        return candidate.length() > 100 ? candidate.substring(0, 100) : candidate;
    }

    private static AppException invalidGoogleToken() {
        return new AppException(HttpStatus.UNAUTHORIZED, "INVALID_GOOGLE_TOKEN", "Invalid Google ID token");
    }
}
