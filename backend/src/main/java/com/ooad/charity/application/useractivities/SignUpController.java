package com.ooad.charity.application.useractivities;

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
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * SignUpController — Application::UserActivities (UC 2.2: Đăng ký tài khoản).
 * Sở hữu: Mảng 1.
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class SignUpController {

    private final UserDB userDB;
    private final AuthSecurityService authSecurityService;
    private final AuditLogger auditLogger;

    @PostMapping("/signup")
    @Transactional
    public ApiResponse<Map<String, Object>> signUp(@Valid @RequestBody SignUpRequest req) {
        String role = req.getRole().toUpperCase();
        if (!authSecurityService.validateAllowedRole(role)) {
            throw new BusinessException("Chỉ cho phép tự đăng ký với vai trò DONOR, VOLUNTEER hoặc BENEFICIARY.");
        }
        if (!authSecurityService.isStrongPassword(req.getPassword())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Mật khẩu phải có tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.");
        }
        if (userDB.existsByUsernameOrEmail(req.getUsername(), req.getEmail())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Tên đăng nhập hoặc email đã tồn tại.");
        }

        String accountId = "ACC-" + role.substring(0, 3) + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Account account = Account.builder()
                .accountId(accountId)
                .username(req.getUsername().trim())
                .passwordHash(authSecurityService.hashPassword(req.getPassword()))
                .role(role)
                .status("ACTIVE")
                .fullName(req.getFullName().trim())
                .email(req.getEmail().trim())
                .phoneNumber(req.getPhoneNumber())
                .failedLoginAttempts(0)
                .build();
        userDB.insert(account);

        if ("VOLUNTEER".equals(role)) {
            userDB.saveVolunteer(Volunteer.builder()
                    .volunteerId(accountId)
                    .skills(req.getSkills())
                    .availability(req.getAvailability())
                    .build());
        } else if ("BENEFICIARY".equals(role)) {
            userDB.saveBeneficiary(Beneficiary.builder()
                    .beneficiaryId(accountId)
                    .address(req.getAddress())
                    .circumstanceSummary(req.getCircumstanceSummary())
                    .build());
        }

        auditLogger.log(account.getUsername(), "SIGN_UP", accountId, "role=" + account.getRole());

        return ApiResponse.ok("Đăng ký tài khoản thành công.", Map.of(
                "accountId", accountId,
                "username", account.getUsername(),
                "role", account.getRole()
        ));
    }

    @Data
    public static class SignUpRequest {
        @NotBlank
        private String username;
        @NotBlank
        @Size(min = 8, message = "Mật khẩu tối thiểu 8 ký tự")
        private String password;
        @NotBlank
        private String fullName;
        @NotBlank
        @Email
        private String email;
        private String phoneNumber;
        @NotBlank
        private String role;
        private String skills;
        private String availability;
        private String address;
        private String circumstanceSummary;
    }
}
