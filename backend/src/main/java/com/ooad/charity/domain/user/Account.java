package com.ooad.charity.domain.user;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "account")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Account {

    @Id
    @Column(name = "account_id", length = 32)
    private String accountId;

    @Column(name = "username", length = 50, nullable = false, unique = true)
    private String username;

    @JsonIgnore
    @Column(name = "password_hash", length = 255, nullable = false)
    private String passwordHash;

    @Column(name = "role", length = 32, nullable = false)
    private String role; // DONOR, VOLUNTEER, BENEFICIARY, ADMIN, ACCOUNTANT

    @Column(name = "status", length = 32, nullable = false)
    private String status; // ACTIVE, LOCKED

    @Column(name = "full_name", length = 100, nullable = false)
    private String fullName;

    @Column(name = "email", length = 100, nullable = false, unique = true)
    private String email;

    @Column(name = "phone_number", length = 20)
    private String phoneNumber;

    @Column(name = "failed_login_attempts", nullable = false)
    private int failedLoginAttempts;

    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @Column(name = "lock_reason", length = 255)
    private String lockReason;

    @JsonIgnore
    @Column(name = "totp_secret", length = 64)
    private String totpSecret;

    @Version
    @Column(name = "version", nullable = false)
    private Integer version;

    /** Kiểm tra tài khoản đang bị khóa vĩnh viễn hoặc đang trong thời gian tạm khóa (UC 2.1). */
    public boolean isLockedOrInactive(LocalDateTime now) {
        return "LOCKED".equalsIgnoreCase(this.status)
                || (this.lockedUntil != null && this.lockedUntil.isAfter(now));
    }

    /** Tăng bộ đếm đăng nhập sai liên tiếp (UC 2.1). */
    public int incrementFailedLogin() {
        this.failedLoginAttempts = this.failedLoginAttempts + 1;
        return this.failedLoginAttempts;
    }

    /** Tạm khóa tài khoản trong số phút cấu hình sau khi vượt ngưỡng sai mật khẩu (UC 2.1). */
    public void lockAccount(LocalDateTime now, int lockDurationMinutes) {
        this.lockedUntil = now.plusMinutes(lockDurationMinutes);
    }

    /** Đặt lại bộ đếm đăng nhập sai và xóa mốc tạm khóa (UC 2.1). */
    public void resetFailedLogin() {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
    }

    /** Cập nhật mật khẩu đã băm BCrypt và xóa trạng thái tạm khóa (UC 2.3). */
    public boolean updatePassword(String newPasswordHash) {
        this.passwordHash = newPasswordHash;
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
        return true;
    }
}
