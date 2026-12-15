package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.security.AuthSecurityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * UserManagementController — Application::AdminActivities (UC 2.13: Quản lý người dùng).
 * Sở hữu: Mảng 2.
 */
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class UserManagementController {

    private final UserDB userDB;
    private final AuthSecurityService authSecurityService;
    private final AuditLogger auditLogger;

    @GetMapping
    public ApiResponse<List<Account>> listAccounts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(userDB.searchAccounts(keyword, role, status));
    }

    @PutMapping("/{accountId}")
    @Transactional
    public ApiResponse<Account> updateAccount(
            Authentication auth,
            @PathVariable String accountId,
            @Valid @RequestBody UpdateAccountRequest req
    ) {
        Account acc = userDB.getAccountById(accountId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));
        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            String normalizedEmail = req.getEmail().trim();
            if (userDB.isEmailUsedByOther(normalizedEmail, accountId)) {
                throw new BusinessException(HttpStatus.CONFLICT, "Địa chỉ email đã được sử dụng bởi tài khoản khác.");
            }
            acc.setEmail(normalizedEmail);
        }
        if (req.getFullName() != null) {
            if (req.getFullName().isBlank()) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "Họ và tên không được để trống.");
            }
            acc.setFullName(req.getFullName().trim());
        }
        if (req.getPhoneNumber() != null) acc.setPhoneNumber(req.getPhoneNumber().trim());
        if (req.getRole() != null && !req.getRole().isBlank()) {
            String nextRole = req.getRole().trim().toUpperCase();
            if (!authSecurityService.isValidRole(nextRole)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "Vai trò phân quyền không hợp lệ.");
            }
            if (accountId.equals(auth.getName()) && !"ADMIN".equals(nextRole)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST,
                        "Quản trị viên không được tự hạ vai trò quản trị của chính mình.");
            }
            acc.setRole(nextRole);
            if ("VOLUNTEER".equals(nextRole)) {
                userDB.ensureVolunteerProfile(accountId);
            } else if ("BENEFICIARY".equals(nextRole)) {
                userDB.ensureBeneficiaryProfile(accountId);
            }
        }

        Account saved = userDB.update(acc);
        auditLogger.log(auth.getName(), "UPDATE_ACCOUNT", accountId, "role=" + saved.getRole());
        return ApiResponse.ok("Cập nhật tài khoản thành công.", saved);
    }

    @PostMapping("/{accountId}/toggle-lock")
    @Transactional
    public ApiResponse<Account> toggleLock(
            Authentication auth,
            @PathVariable String accountId,
            @RequestBody(required = false) LockRequest req
    ) {
        Account acc = userDB.getAccountById(accountId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));
        boolean locking = !"LOCKED".equalsIgnoreCase(acc.getStatus());
        if (locking && accountId.equals(auth.getName())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Quản trị viên không được phép tự khóa tài khoản của chính mình đang đăng nhập.");
        }
        if (locking && (req == null || req.getReason() == null || req.getReason().isBlank())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do khi khóa tài khoản.");
        }
        acc.setStatus(locking ? "LOCKED" : "ACTIVE");
        acc.setLockReason(locking ? req.getReason().trim() : null);
        if (locking) {
            userDB.invalidateSessionsByAccount(accountId);
        } else {
            acc.setFailedLoginAttempts(0);
            acc.setLockedUntil(null);
        }
        Account saved = userDB.saveAccount(acc);
        auditLogger.log(auth.getName(), locking ? "LOCK_ACCOUNT" : "UNLOCK_ACCOUNT", accountId, saved.getLockReason());
        return ApiResponse.ok("Đã cập nhật trạng thái tài khoản.", saved);
    }

    @Data
    public static class UpdateAccountRequest {
        private String fullName;
        @Email(message = "Địa chỉ email không đúng định dạng")
        private String email;
        private String phoneNumber;
        private String role;
    }

    @Data
    public static class LockRequest {
        private String reason;
    }
}
