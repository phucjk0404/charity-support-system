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

    @PostMapping({"/signup", "/register"})
    @Transactional
    public ApiResponse<Map<String, Object>> signUp(@Valid @RequestBody SignUpRequest req) {
        String role = req.getRole().trim().toUpperCase();
        String username = req.getUsername().trim();
        String email = req.getEmail().trim();
        String fullName = req.getFullName().trim();
        String phone = req.getPhoneNumber() != null && !req.getPhoneNumber().isBlank()
                ? req.getPhoneNumber().trim()
                : null;

        if (!authSecurityService.validateAllowedRole(role)) {
            throw new BusinessException("Chỉ cho phép tự đăng ký với vai trò DONOR, VOLUNTEER hoặc BENEFICIARY.");
        }
        if (req.getConfirmPassword() != null && !req.getPassword().equals(req.getConfirmPassword())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Mật khẩu xác nhận không khớp.");
        }
        if (!authSecurityService.validatePasswordPolicy(req.getPassword())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Mật khẩu phải có tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.");
        }
        if (phone != null && !phone.matches("^[0-9+\\-\\s]{9,15}$")) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Số điện thoại không đúng định dạng (9–15 chữ số).");
        }
        if (userDB.existsByUsernameOrEmail(username, email)) {
            throw new BusinessException(HttpStatus.CONFLICT, "Tên đăng nhập hoặc email đã tồn tại.");
        }

        String accountId = "ACC-" + role.substring(0, 3) + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Account account = Account.builder()
                .accountId(accountId)
                .username(username)
                .passwordHash(authSecurityService.hashPassword(req.getPassword()))
                .role(role)
                .status("ACTIVE")
                .fullName(fullName)
                .email(email)
                .phoneNumber(phone)
                .failedLoginAttempts(0)
                .build();
        userDB.insert(account);

        if ("VOLUNTEER".equals(role)) {
            userDB.saveVolunteer(Volunteer.builder()
                    .volunteerId(accountId)
                    .skills(req.getSkills() != null ? req.getSkills().trim() : null)
                    .availability(req.getAvailability() != null ? req.getAvailability().trim() : null)
                    .build());
        } else if ("BENEFICIARY".equals(role)) {
            userDB.saveBeneficiary(Beneficiary.builder()
                    .beneficiaryId(accountId)
                    .address(req.getAddress() != null ? req.getAddress().trim() : null)
                    .circumstanceSummary(req.getCircumstanceSummary() != null ? req.getCircumstanceSummary().trim() : null)
                    .build());
        }

        auditLogger.log(account.getUsername(), "SIGN_UP", accountId, "role=" + account.getRole());

        return ApiResponse.ok("Đăng ký tài khoản thành công.", Map.of(
                "accountId", accountId,
                "username", account.getUsername(),
                "fullName", account.getFullName(),
                "email", account.getEmail(),
                "phoneNumber", account.getPhoneNumber() != null ? account.getPhoneNumber() : "",
                "role", account.getRole(),
                "status", account.getStatus()
        ));
    }

    @Data
    public static class SignUpRequest {
        @NotBlank(message = "Vui lòng nhập tên đăng nhập.")
        private String username;
        @NotBlank(message = "Vui lòng nhập mật khẩu.")
        @Size(min = 8, message = "Mật khẩu tối thiểu 8 ký tự")
        private String password;
        private String confirmPassword;
        @NotBlank(message = "Vui lòng nhập họ và tên.")
        private String fullName;
        @NotBlank(message = "Vui lòng nhập địa chỉ email.")
        @Email(message = "Địa chỉ email không đúng định dạng.")
        private String email;
        private String phoneNumber;
        @NotBlank(message = "Vui lòng chọn vai trò đăng ký.")
        private String role;
        private String skills;
        private String availability;
        private String address;
        private String circumstanceSummary;
    }
}
