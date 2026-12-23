package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Beneficiary;
import com.ooad.charity.domain.user.Volunteer;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.security.AuthSecurityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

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
    @Transactional(readOnly = true)
    public ApiResponse<List<UserAccountDTO>> listAccounts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status
    ) {
        List<UserAccountDTO> result = userDB.searchAccounts(keyword, role, status).stream()
                .map(this::toUserDTO)
                .toList();
        return ApiResponse.ok(result);
    }

    @GetMapping("/{accountId}")
    @Transactional(readOnly = true)
    public ApiResponse<UserAccountDTO> getAccountDetail(@PathVariable String accountId) {
        Account acc = userDB.getAccountById(accountId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));
        return ApiResponse.ok(toUserDTO(acc));
    }

    @PutMapping("/{accountId}")
    @Transactional
    public ApiResponse<UserAccountDTO> updateAccount(
            Authentication auth,
            @PathVariable String accountId,
            @Valid @RequestBody UpdateAccountRequest req
    ) {
        Account acc = userDB.getAccountById(accountId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));

        if (req.getVersion() != null && !req.getVersion().equals(acc.getVersion())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Dữ liệu tài khoản vừa được cập nhật bởi phiên khác. Vui lòng tải lại và thử lại.");
        }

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
        if (req.getPhoneNumber() != null) {
            acc.setPhoneNumber(req.getPhoneNumber().trim());
        }
        boolean roleChanged = false;
        if (req.getRole() != null && !req.getRole().isBlank()) {
            String nextRole = req.getRole().trim().toUpperCase();
            if (!authSecurityService.isValidRole(nextRole)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "Vai trò phân quyền không hợp lệ.");
            }
            if (accountId.equals(auth.getName()) && !"ADMIN".equals(nextRole)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST,
                        "Quản trị viên không được tự hạ vai trò quản trị của chính mình.");
            }
            if (!nextRole.equalsIgnoreCase(acc.getRole())) {
                roleChanged = true;
            }
            acc.setRole(nextRole);
        }

        if ("VOLUNTEER".equals(acc.getRole())) {
            Volunteer volunteer = userDB.ensureVolunteerProfile(accountId);
            if (req.getSkills() != null) volunteer.setSkills(req.getSkills().trim());
            if (req.getAvailability() != null) volunteer.setAvailability(req.getAvailability().trim());
            userDB.saveVolunteer(volunteer);
        } else if ("BENEFICIARY".equals(acc.getRole())) {
            Beneficiary beneficiary = userDB.ensureBeneficiaryProfile(accountId);
            if (req.getAddress() != null) beneficiary.setAddress(req.getAddress().trim());
            if (req.getCircumstanceSummary() != null) {
                beneficiary.setCircumstanceSummary(req.getCircumstanceSummary().trim());
            }
            userDB.saveBeneficiary(beneficiary);
        }

        Account saved = userDB.update(acc);
        if (roleChanged) {
            userDB.invalidateSessionsByAccount(accountId);
        }
        auditLogger.log(auth.getName(), "UPDATE_ACCOUNT", accountId, "role=" + saved.getRole());
        return ApiResponse.ok("Cập nhật tài khoản thành công.", toUserDTO(saved));
    }

    @PostMapping("/{accountId}/toggle-lock")
    @Transactional
    public ApiResponse<UserAccountDTO> toggleLock(
            Authentication auth,
            @PathVariable String accountId,
            @RequestBody(required = false) LockRequest req
    ) {
        Account acc = userDB.getAccountById(accountId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));
        if (req != null && req.getVersion() != null && !req.getVersion().equals(acc.getVersion())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Trạng thái tài khoản vừa được cập nhật bởi phiên khác. Vui lòng tải lại và thử lại.");
        }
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
        Account saved = userDB.update(acc);
        auditLogger.log(auth.getName(), locking ? "LOCK_ACCOUNT" : "UNLOCK_ACCOUNT", accountId, saved.getLockReason());
        return ApiResponse.ok(
                locking ? "Đã khóa tài khoản và thu hồi toàn bộ phiên đăng nhập." : "Đã mở khóa tài khoản thành công.",
                toUserDTO(saved)
        );
    }

    private UserAccountDTO toUserDTO(Account acc) {
        Optional<Volunteer> volunteer = "VOLUNTEER".equalsIgnoreCase(acc.getRole())
                ? userDB.getVolunteerById(acc.getAccountId())
                : Optional.empty();
        Optional<Beneficiary> beneficiary = "BENEFICIARY".equalsIgnoreCase(acc.getRole())
                ? userDB.getBeneficiaryById(acc.getAccountId())
                : Optional.empty();

        return UserAccountDTO.builder()
                .accountId(acc.getAccountId())
                .username(acc.getUsername())
                .role(acc.getRole())
                .status(acc.getStatus())
                .fullName(acc.getFullName())
                .email(acc.getEmail())
                .phoneNumber(acc.getPhoneNumber())
                .failedLoginAttempts(acc.getFailedLoginAttempts())
                .lockedUntil(acc.getLockedUntil())
                .lockReason(acc.getLockReason())
                .version(acc.getVersion())
                .skills(volunteer.map(Volunteer::getSkills).orElse(null))
                .availability(volunteer.map(Volunteer::getAvailability).orElse(null))
                .address(beneficiary.map(Beneficiary::getAddress).orElse(null))
                .circumstanceSummary(beneficiary.map(Beneficiary::getCircumstanceSummary).orElse(null))
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserAccountDTO {
        private String accountId;
        private String username;
        private String role;
        private String status;
        private String fullName;
        private String email;
        private String phoneNumber;
        private int failedLoginAttempts;
        private LocalDateTime lockedUntil;
        private String lockReason;
        private Integer version;
        private String skills;
        private String availability;
        private String address;
        private String circumstanceSummary;
    }

    @Data
    public static class UpdateAccountRequest {
        private String fullName;
        @Email(message = "Địa chỉ email không đúng định dạng")
        private String email;
        private String phoneNumber;
        private String role;
        private Integer version;
        private String skills;
        private String availability;
        private String address;
        private String circumstanceSummary;
    }

    @Data
    public static class LockRequest {
        private String reason;
        private Integer version;
    }
}
