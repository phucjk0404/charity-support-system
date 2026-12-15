package com.ooad.charity.application.useractivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.SignInSession;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.security.AuthSecurityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * SignInController — Application::UserActivities (UC 2.1 Đăng nhập & UC 2.3 Quên mật khẩu).
 * Sở hữu: Mảng 1.
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class SignInController {

    private final UserDB userDB;
    private final AuthSecurityService authSecurityService;
    private final AuditLogger auditLogger;

    @Value("${app.security.max-failed-login-attempts:5}")
    private int maxFailedAttempts;

    @Value("${app.security.lock-duration-minutes:15}")
    private int lockDurationMinutes;

    @Value("${app.security.jwt-max-age-hours:24}")
    private int jwtMaxAgeHours;

    @PostMapping("/signin")
    @Transactional(noRollbackFor = BusinessException.class)
    public ApiResponse<Map<String, Object>> signIn(@Valid @RequestBody SignInRequest req) {
        Account account = userDB.findByUsernameOrEmail(req.getUsername())
                .orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu."));

        LocalDateTime now = LocalDateTime.now();
        if ("LOCKED".equalsIgnoreCase(account.getStatus())
                || (account.getLockedUntil() != null && account.getLockedUntil().isAfter(now))) {
            throw new BusinessException(HttpStatus.LOCKED, "Tài khoản đang bị khóa. Vui lòng thử lại sau.");
        }

        // AS01 Supplementary Mục 7.3.1: đặt lại bộ đếm về 0 ngay khi hết thời gian tạm khóa 15 phút
        if (account.getLockedUntil() != null && !account.getLockedUntil().isAfter(now)) {
            account.setFailedLoginAttempts(0);
            account.setLockedUntil(null);
            userDB.saveAccount(account);
        }

        if (!authSecurityService.verifyPassword(req.getPassword(), account.getPasswordHash())) {
            int attempts = account.getFailedLoginAttempts() + 1;
            account.setFailedLoginAttempts(attempts);
            if (attempts >= maxFailedAttempts) {
                account.setLockedUntil(now.plusMinutes(lockDurationMinutes));
                auditLogger.log(account.getUsername(), "AUTO_LOCK_ACCOUNT", account.getAccountId(),
                        "Sai mật khẩu " + attempts + " lần liên tiếp");
            }
            userDB.saveAccount(account);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu.");
        }

        if ("ADMIN".equalsIgnoreCase(account.getRole()) || "ACCOUNTANT".equalsIgnoreCase(account.getRole())) {
            if (req.getOtp() == null || req.getOtp().isBlank()) {
                return ApiResponse.ok("OTP_REQUIRED", Map.of("requireOtp", true));
            }
            if (!authSecurityService.verifyOtp(account, req.getOtp())) {
                auditLogger.log(account.getUsername(), "SIGN_IN_OTP_FAILED", account.getAccountId(), "Mã OTP không hợp lệ");
                throw new BusinessException(HttpStatus.UNAUTHORIZED, "Mã OTP không hợp lệ.");
            }
        }

        account.setFailedLoginAttempts(0);
        account.setLockedUntil(null);
        userDB.saveAccount(account);

        String sessionId = UUID.randomUUID().toString();
        String jwt = authSecurityService.issueAccessToken(account, sessionId);

        userDB.saveSession(SignInSession.builder()
                .sessionId(sessionId)
                .accountId(account.getAccountId())
                .jwtToken(jwt)
                .createdAt(now)
                .lastAccessedAt(now)
                .expiresAt(now.plusHours(jwtMaxAgeHours))
                .active(true)
                .build());

        auditLogger.log(account.getUsername(), "SIGN_IN", account.getAccountId(), "role=" + account.getRole());

        return ApiResponse.ok("Đăng nhập thành công.", Map.of(
                "accessToken", jwt,
                "accountId", account.getAccountId(),
                "username", account.getUsername(),
                "fullName", account.getFullName(),
                "email", account.getEmail(),
                "phoneNumber", account.getPhoneNumber() != null ? account.getPhoneNumber() : "",
                "role", account.getRole()
        ));
    }

    @PostMapping("/signout")
    @PreAuthorize("isAuthenticated()")
    @Transactional
    public ApiResponse<Void> signOut(
            Authentication auth,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        String sessionId = auth != null && auth.getDetails() instanceof String s ? s : null;
        if (sessionId != null && !sessionId.isBlank()) {
            userDB.getSessionById(sessionId).ifPresent(session -> {
                session.setActive(false);
                userDB.saveSession(session);
            });
        } else if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            userDB.findActiveSessionByToken(token).ifPresent(session -> {
                session.setActive(false);
                userDB.saveSession(session);
            });
        }
        if (auth != null) {
            auditLogger.log(auth.getName(), "SIGN_OUT", auth.getName(), "Session invalidated");
        }
        return ApiResponse.ok("Đã đăng xuất và hủy phiên làm việc.", null);
    }

    @Data
    public static class SignInRequest {
        @NotBlank
        private String username;
        @NotBlank
        private String password;
        private String otp;
    }
}
