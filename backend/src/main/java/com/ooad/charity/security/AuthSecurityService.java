package com.ooad.charity.security;

import com.ooad.charity.domain.user.Account;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Set;

/**
 * AuthSecurityService — Dịch vụ bảo mật dùng chung gói Business Services::Security
 * (Architecture Handbook Mục 2.3.1).
 */
@Service
public class AuthSecurityService {

    private static final Set<String> SELF_REGISTER_ROLES = Set.of("DONOR", "VOLUNTEER", "BENEFICIARY");
    private static final Set<String> ALL_VALID_ROLES = Set.of("ADMIN", "ACCOUNTANT", "DONOR", "VOLUNTEER", "BENEFICIARY");

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final SecretKey signingKey;
    private final long jwtMaxAgeHours;
    private final String demoTotpCode;

    public AuthSecurityService(
            @Value("${app.security.jwt-secret}") String secret,
            @Value("${app.security.jwt-max-age-hours:24}") long jwtMaxAgeHours,
            @Value("${app.security.demo-totp-code:123456}") String demoTotpCode
    ) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.jwtMaxAgeHours = jwtMaxAgeHours;
        this.demoTotpCode = demoTotpCode;
    }

    public String hashPassword(String rawPassword) {
        return passwordEncoder.encode(rawPassword);
    }

    public boolean verifyPassword(String rawPassword, String passwordHash) {
        return passwordEncoder.matches(rawPassword, passwordHash);
    }

    public boolean validateAllowedRole(String role) {
        return role != null && SELF_REGISTER_ROLES.contains(role.toUpperCase());
    }

    /** Kiểm tra vai trò có thuộc 5 vai trò RBAC chuẩn của hệ thống hay không. */
    public boolean isValidRole(String role) {
        return role != null && ALL_VALID_ROLES.contains(role.trim().toUpperCase());
    }

    /**
     * Kiểm tra độ mạnh mật khẩu theo AS01 Supplementary Specification Mục 7.1.7:
     * tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.
     */
    public boolean isStrongPassword(String rawPassword) {
        if (rawPassword == null || rawPassword.length() < 8) {
            return false;
        }
        boolean hasLetter = false;
        boolean hasDigit = false;
        for (int i = 0; i < rawPassword.length(); i++) {
            char c = rawPassword.charAt(i);
            if (Character.isLetter(c)) hasLetter = true;
            else if (Character.isDigit(c)) hasDigit = true;
        }
        return hasLetter && hasDigit;
    }

    /** Alias chuẩn VOPC UC 2.3 (AuthSecurityService.validatePasswordPolicy). */
    public boolean validatePasswordPolicy(String rawPassword) {
        return isStrongPassword(rawPassword);
    }

    public boolean verifyOtp(Account account, String otpCode) {
        if (otpCode == null || otpCode.isBlank()) {
            return false;
        }
        // Phase 0: hỗ trợ mã OTP demo cố định; có thể nâng cấp sang TOTP RFC 6238 theo account.getTotpSecret()
        return demoTotpCode.equals(otpCode.trim());
    }

    /** Cấp token thách thức OTP ngắn hạn (5 phút) cho bước POST /api/auth/verify-otp (UC 2.1). */
    public String issueOtpChallengeToken(Account account) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(account.getAccountId())
                .claim("purpose", "OTP_CHALLENGE")
                .claim("role", account.getRole())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(5, ChronoUnit.MINUTES)))
                .signWith(signingKey)
                .compact();
    }

    public boolean verifyOtpChallengeToken(String token, String expectedAccountId) {
        return verifyScopedToken(token, expectedAccountId, "OTP_CHALLENGE");
    }

    /** Cấp token khôi phục mật khẩu ngắn hạn (10 phút) sau bước /forgot-password/verify (UC 2.3). */
    public String issueRecoveryToken(Account account) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(account.getAccountId())
                .claim("purpose", "PASSWORD_RESET")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(10, ChronoUnit.MINUTES)))
                .signWith(signingKey)
                .compact();
    }

    public boolean verifyRecoveryToken(String token, String expectedAccountId) {
        return verifyScopedToken(token, expectedAccountId, "PASSWORD_RESET");
    }

    private boolean verifyScopedToken(String token, String expectedAccountId, String expectedPurpose) {
        if (token == null || token.isBlank() || expectedAccountId == null || expectedAccountId.isBlank()) {
            return false;
        }
        try {
            Claims claims = verifyAccessToken(token.trim());
            return expectedAccountId.equals(claims.getSubject())
                    && expectedPurpose.equals(claims.get("purpose", String.class));
        } catch (Exception ex) {
            return false;
        }
    }

    public String issueAccessToken(Account account, String sessionId) {
        Instant now = Instant.now();
        Instant exp = now.plus(jwtMaxAgeHours, ChronoUnit.HOURS);
        return Jwts.builder()
                .subject(account.getAccountId())
                .claim("username", account.getUsername())
                .claim("role", account.getRole())
                .claim("sessionId", sessionId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .signWith(signingKey)
                .compact();
    }

    public Claims verifyAccessToken(String jwtToken) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(jwtToken)
                .getPayload();
    }

    public boolean hasRole(String actualRole, String requiredRole) {
        return actualRole != null && actualRole.equalsIgnoreCase(requiredRole);
    }
}
