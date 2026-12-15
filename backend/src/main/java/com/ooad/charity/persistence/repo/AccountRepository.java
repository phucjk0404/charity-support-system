package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.user.Account;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, String> {
    Optional<Account> findByUsernameIgnoreCase(String username);
    Optional<Account> findByEmailIgnoreCase(String email);
    boolean existsByUsernameIgnoreCaseOrEmailIgnoreCase(String username, String email);
    boolean existsByEmailIgnoreCaseAndAccountIdNot(String email, String accountId);
    List<Account> findByRole(String role);
    List<Account> findByStatus(String status);
}
