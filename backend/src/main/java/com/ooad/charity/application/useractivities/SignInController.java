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

    @PostMapping({"/signin", "/login"})
    @Transactional(noRollbackFor = BusinessException.class)
    public ApiResponse<Map<String, Object>> signIn(@Valid @RequestBody SignInRequest req) {
        Account account = userDB.findByUsernameOrEmail(req.getUsername())
                .orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu."));

        LocalDateTime now = LocalDateTime.now();
        if (account.isLockedOrInactive(now)) {
            throw new BusinessException(HttpStatus.LOCKED, "Tài khoản đang bị khóa. Vui lòng thử lại sau.");
        }

        // AS01 Supplementary Mục 7.3.1: đặt lại bộ đếm về 0 ngay khi hết thời gian tạm khóa 15 phút
        if (account.getLockedUntil() != null && !account.getLockedUntil().isAfter(now)) {
            account.resetFailedLogin();
            userDB.update(account);
        }

        if (!authSecurityService.verifyPassword(req.getPassword(), account.getPasswordHash())) {
            int attempts = account.incrementFailedLogin();
            if (attempts >= maxFailedAttempts) {
                account.lockAccount(now, lockDurationMinutes);
                auditLogger.log(account.getUsername(), "AUTO_LOCK_ACCOUNT", account.getAccountId(),
                        "Sai mật khẩu " + attempts + " lần liên tiếp");
                userDB.update(account);
                throw new BusinessException(HttpStatus.UNAUTHORIZED,
                        "Tài khoản đã bị tạm khóa " + lockDurationMinutes + " phút do nhập sai mật khẩu "
                                + maxFailedAttempts + " lần liên tiếp.");
            }
            userDB.update(account);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu.");
        }

        if ("ADMIN".equalsIgnoreCase(account.getRole()) || "ACCOUNTANT".equalsIgnoreCase(account.getRole())) {
            if (req.getOtp() == null || req.getOtp().isBlank()) {
                String otpChallengeToken = authSecurityService.issueOtpChallengeToken(account);
                return ApiResponse.ok("OTP_REQUIRED", Map.of(
                        "requireOtp", true,
                        "accountId", account.getAccountId(),
                        "otpChallengeToken", otpChallengeToken
                ));
            }
            if (!authSecurityService.verifyOtp(account, req.getOtp())) {
                auditLogger.log(account.getUsername(), "SIGN_IN_OTP_FAILED", account.getAccountId(), "Mã OTP không hợp lệ");
                throw new BusinessException(HttpStatus.UNAUTHORIZED, "Mã OTP không hợp lệ.");
            }
        }

        return completeSignIn(account, now);
    }

    /** UC 2.1 (Bước 2 cho Admin/Kế toán): xác thực OTP độc lập theo AS03 Hình 2.1.4a (POST /api/auth/verify-otp). */
    @PostMapping("/verify-otp")
    @Transactional
    public ApiResponse<Map<String, Object>> verifyOtp(@Valid @RequestBody VerifyOtpRequest req) {
        if (!authSecurityService.verifyOtpChallengeToken(req.getOtpChallengeToken(), req.getAccountId())) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Phiên xác thực OTP không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.");
        }
        Account account = userDB.getAccountById(req.getAccountId())
                .orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại."));

        LocalDateTime now = LocalDateTime.now();
        if (account.isLockedOrInactive(now)) {
            throw new BusinessException(HttpStatus.LOCKED, "Tài khoản đang bị khóa. Vui lòng thử lại sau.");
        }
        if (!authSecurityService.verifyOtp(account, req.getOtp())) {
            auditLogger.log(account.getUsername(), "SIGN_IN_OTP_FAILED", account.getAccountId(), "Mã OTP không hợp lệ");
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Mã OTP không hợp lệ.");
        }
        return completeSignIn(account, now);
    }

    /** UC 2.3 (Bước 1): xác minh tài khoản và email/SĐT khôi phục theo AS03 Hình 2.3.4a. */
    @PostMapping("/forgot-password/verify")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> verifyRecoveryAccount(@Valid @RequestBody ForgotPasswordVerifyRequest req) {
        Account account = userDB.verifyRecoveryInfo(req.getAccount(), req.getRecoveryContact())
                .orElseThrow(() -> {
                    auditLogger.log(req.getAccount().trim(), "PASSWORD_RECOVERY_FAILED", "UNKNOWN",
                            "Thông tin tài khoản hoặc liên hệ khôi phục không khớp");
                    return new BusinessException(HttpStatus.NOT_FOUND,
                            "Không tìm thấy tài khoản hoặc thông tin xác minh không khớp.");
                });

        if ("LOCKED".equalsIgnoreCase(account.getStatus())) {
            throw new BusinessException(HttpStatus.LOCKED,
                    "Tài khoản đang bị Quản trị viên khóa. Vui lòng liên hệ quản trị hệ thống.");
        }

        String recoveryToken = authSecurityService.issueRecoveryToken(account);
        auditLogger.log(account.getUsername(), "PASSWORD_RECOVERY_VERIFIED", account.getAccountId(),
                "Xác minh thông tin khôi phục mật khẩu thành công");

        return ApiResponse.ok("Xác minh tài khoản thành công. Vui lòng đặt mật khẩu mới.", Map.of(
                "accountId", account.getAccountId(),
                "username", account.getUsername(),
                "recoveryToken", recoveryToken
        ));
    }

    /** UC 2.3 (Bước 2): đặt lại mật khẩu mới đã băm BCrypt và hủy toàn bộ phiên cũ (AS03 Hình 2.3.4a). */
    @PostMapping("/forgot-password/reset")
    @Transactional
    public ApiResponse<Map<String, Object>> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        if (!authSecurityService.verifyRecoveryToken(req.getRecoveryToken(), req.getAccountId())) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED,
                    "Phiên khôi phục mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng xác minh lại.");
        }
        if (req.getConfirmPassword() != null && !req.getNewPassword().equals(req.getConfirmPassword())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Mật khẩu xác nhận không khớp.");
        }
        if (!authSecurityService.validatePasswordPolicy(req.getNewPassword())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Mật khẩu mới phải có tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.");
        }

        Account account = userDB.getAccountById(req.getAccountId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));
        if ("LOCKED".equalsIgnoreCase(account.getStatus())) {
            throw new BusinessException(HttpStatus.LOCKED,
                    "Tài khoản đang bị Quản trị viên khóa. Vui lòng liên hệ quản trị hệ thống.");
        }

        String passwordHash = authSecurityService.hashPassword(req.getNewPassword());
        account.updatePassword(passwordHash);
        userDB.update(account);
        userDB.invalidateSessionsByAccount(account.getAccountId());

        auditLogger.log(account.getUsername(), "PASSWORD_RESET", account.getAccountId(),
                "Đặt lại mật khẩu thành công và hủy toàn bộ phiên đăng nhập cũ");

        return ApiResponse.ok("Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.", Map.of(
                "accountId", account.getAccountId(),
                "username", account.getUsername(),
                "resetSuccess", true
        ));
    }

    private ApiResponse<Map<String, Object>> completeSignIn(Account account, LocalDateTime now) {
        account.resetFailedLogin();
        userDB.update(account);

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
        @NotBlank(message = "Vui lòng nhập tên đăng nhập hoặc email.")
        private String username;
        @NotBlank(message = "Vui lòng nhập mật khẩu.")
        private String password;
        private String otp;
    }

    @Data
    public static class VerifyOtpRequest {
        @NotBlank(message = "Thiếu mã tài khoản.")
        private String accountId;
        @NotBlank(message = "Thiếu phiên xác thực OTP.")
        private String otpChallengeToken;
        @NotBlank(message = "Vui lòng nhập mã OTP.")
        private String otp;
    }

    @Data
    public static class ForgotPasswordVerifyRequest {
        @NotBlank(message = "Vui lòng nhập tên đăng nhập hoặc email.")
        private String account;
        @NotBlank(message = "Vui lòng nhập email hoặc số điện thoại xác minh.")
        private String recoveryContact;
    }

    @Data
    public static class ResetPasswordRequest {
        @NotBlank(message = "Thiếu mã tài khoản.")
        private String accountId;
        @NotBlank(message = "Thiếu mã phiên khôi phục.")
        private String recoveryToken;
        @NotBlank(message = "Vui lòng nhập mật khẩu mới.")
        private String newPassword;
        private String confirmPassword;
    }
}
