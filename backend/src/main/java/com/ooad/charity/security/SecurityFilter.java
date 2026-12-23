package com.ooad.charity.security;

import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.SignInSession;
import com.ooad.charity.persistence.UserDB;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * SecurityFilter — Bộ lọc JWT đứng trước mọi RestController (Architecture Handbook Mục 2.3.1).
 * Kiểm tra đồng thời:
 * 1) Chữ ký & thời hạn JWT (tối đa 24h),
 * 2) Trạng thái phiên SignInSession (active = true, chưa vượt quá expiresAt, chưa quá idle timeout 30 phút),
 * 3) Trạng thái tài khoản Account không bị LOCKED.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SecurityFilter extends OncePerRequestFilter {

    private final AuthSecurityService authSecurityService;
    private final UserDB userDB;

    @Value("${app.security.session-idle-timeout-minutes:30}")
    private long sessionIdleTimeoutMinutes;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            try {
                Claims claims = authSecurityService.verifyAccessToken(token);
                String purpose = claims.get("purpose", String.class);
                String accountId = claims.getSubject();
                String role = claims.get("role", String.class);
                String sessionId = claims.get("sessionId", String.class);

                // Từ chối tuyệt đối mọi token tạm (OTP_CHALLENGE, PASSWORD_RESET) hoặc token thiếu sessionId
                if (purpose != null || role == null || role.isBlank()
                        || !isAccountActive(accountId) || !validateAndTouchSession(sessionId)) {
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }

                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                        accountId,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + role))
                );
                auth.setDetails(sessionId);
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (Exception ex) {
                log.debug("Invalid or expired JWT token: {}", ex.getMessage());
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }

    private boolean isAccountActive(String accountId) {
        if (accountId == null || accountId.isBlank()) return false;
        Optional<Account> accOpt = userDB.getAccountById(accountId);
        if (accOpt.isEmpty()) return false;
        Account acc = accOpt.get();
        if ("LOCKED".equalsIgnoreCase(acc.getStatus())) return false;
        return acc.getLockedUntil() == null || !acc.getLockedUntil().isAfter(LocalDateTime.now());
    }

    private boolean validateAndTouchSession(String sessionId) {
        if (sessionId == null || sessionId.isBlank()) {
            return false;
        }
        Optional<SignInSession> sessionOpt = userDB.getSessionById(sessionId);
        if (sessionOpt.isEmpty()) {
            return false;
        }
        SignInSession session = sessionOpt.get();
        LocalDateTime now = LocalDateTime.now();

        boolean expiredMaxAge = session.getExpiresAt() != null && !session.getExpiresAt().isAfter(now);
        boolean idleExpired = session.getLastAccessedAt() != null
                && !session.getLastAccessedAt().plusMinutes(sessionIdleTimeoutMinutes).isAfter(now);

        if (!session.isActive() || expiredMaxAge || idleExpired) {
            if (session.isActive()) {
                session.setActive(false);
                userDB.saveSession(session);
            }
            return false;
        }

        session.setLastAccessedAt(now);
        userDB.saveSession(session);
        return true;
    }
}
