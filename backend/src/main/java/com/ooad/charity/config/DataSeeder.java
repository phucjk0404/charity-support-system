package com.ooad.charity.config;

import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuthSecurityService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * DataSeeder — Tự động băm mật khẩu BCrypt ("MatKhau123") cho 5 tài khoản mẫu từ V2__seed_data.sql
 * trong lần chạy đầu tiên để đăng nhập hoạt động ngay lập tức.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserDB userDB;
    private final AuthSecurityService authSecurityService;

    @Override
    public void run(String... args) {
        for (Account acc : userDB.getAllAccounts()) {
            if ("{INIT}".equals(acc.getPasswordHash())) {
                acc.setPasswordHash(authSecurityService.hashPassword("MatKhau123"));
                userDB.saveAccount(acc);
                log.info("Initialized BCrypt password for demo account: {} (role={})", acc.getUsername(), acc.getRole());
            }
        }
    }
}
