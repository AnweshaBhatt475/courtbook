package com.courtbook.courtbook.auth;

import java.time.Duration;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import com.courtbook.courtbook.user.User;

@Service
public class JwtService {

    private final JwtEncoder encoder;
    private final long accessTokenMinutes;

    public JwtService(JwtEncoder encoder,
                      @Value("${app.jwt.access-token-minutes}") long accessTokenMinutes) {
        this.encoder = encoder;
        this.accessTokenMinutes = accessTokenMinutes;
    }

    public String createAccessToken(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("courtbook")
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofMinutes(accessTokenMinutes)))
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("role", user.getRole().name())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public long accessTokenSeconds() {
        return accessTokenMinutes * 60;
    }
}