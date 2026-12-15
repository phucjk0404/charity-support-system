package com.ooad.charity.persistence;

import com.ooad.charity.domain.user.*;
import com.ooad.charity.persistence.repo.AccountRepository;
import com.ooad.charity.persistence.repo.NotificationRepository;
import com.ooad.charity.persistence.repo.SignInSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * UserDB — DAO của gói Domain::User (Architecture Handbook Mục 2.3.2).
 */
@Repository
@RequiredArgsConstructor
public class UserDB extends DB {

    private final AccountRepository accountRepository;
    private final SignInSessionRepository sessionRepository;
    private final NotificationRepository notificationRepository;

    public boolean existsByUsernameOrEmail(String username, String email) {
        return accountRepository.existsByUsernameIgnoreCaseOrEmailIgnoreCase(username, email);
    }

    public boolean isEmailUsedByOther(String email, String excludeAccountId) {
        return email != null && accountRepository.existsByEmailIgnoreCaseAndAccountIdNot(email.trim(), excludeAccountId);
    }

    public Optional<Account> findByUsernameOrEmail(String identifier) {
        return accountRepository.findByUsernameIgnoreCase(identifier)
                .or(() -> accountRepository.findByEmailIgnoreCase(identifier));
    }

    public Optional<Account> getAccountById(String accountId) {
        return accountRepository.findById(accountId);
    }

    public List<Account> getAllAccounts() {
        return accountRepository.findAll();
    }

    @Transactional
    public Account insert(Account account) {
        return accountRepository.save(account);
    }

    @Transactional
    public Account saveAccount(Account account) {
        return accountRepository.save(account);
    }

    @Transactional
    public Volunteer saveVolunteer(Volunteer volunteer) {
        return update(volunteer);
    }

    @Transactional
    public Beneficiary saveBeneficiary(Beneficiary beneficiary) {
        return update(beneficiary);
    }

    @Transactional
    public SignInSession saveSession(SignInSession session) {
        return sessionRepository.save(session);
    }

    public Optional<SignInSession> findActiveSessionByToken(String jwtToken) {
        return sessionRepository.findByJwtTokenAndActiveTrue(jwtToken);
    }

    public Optional<SignInSession> getSessionById(String sessionId) {
        return sessionRepository.findById(sessionId);
    }

    @Transactional
    public void invalidateSessionsByAccount(String accountId) {
        List<SignInSession> activeSessions = sessionRepository.findByAccountIdAndActiveTrue(accountId);
        for (SignInSession session : activeSessions) {
            session.setActive(false);
        }
        if (!activeSessions.isEmpty()) {
            sessionRepository.saveAll(activeSessions);
        }
    }

    @Transactional
    public Notification saveNotification(Notification notification) {
        return notificationRepository.save(notification);
    }

    public List<Notification> getNotificationsByRecipient(String accountId) {
        return notificationRepository.findByRecipientAccountIdOrderByCreatedAtDesc(accountId);
    }

    public Optional<Notification> getNotificationById(String notificationId) {
        return notificationRepository.findById(notificationId);
    }

    public List<Notification> getAllNotifications() {
        return notificationRepository.findAll();
    }

    public List<Notification> findPendingRetryNotifications() {
        return notificationRepository.findByDeliveryStatus("PENDING_RETRY");
    }
}
