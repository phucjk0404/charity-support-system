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
        if (identifier == null || identifier.isBlank()) {
            return Optional.empty();
        }
        String trimmed = identifier.trim();
        return accountRepository.findByUsernameIgnoreCase(trimmed)
                .or(() -> accountRepository.findByEmailIgnoreCase(trimmed));
    }

    /**
     * Xác minh thông tin khôi phục mật khẩu theo AS03 UC 2.3 (UserDB.verifyRecoveryInfo):
     * khớp username/email với email hoặc số điện thoại đã đăng ký của tài khoản.
     */
    @Transactional(readOnly = true)
    public Optional<Account> verifyRecoveryInfo(String accountIdentifier, String recoveryContact) {
        if (accountIdentifier == null || accountIdentifier.isBlank()
                || recoveryContact == null || recoveryContact.isBlank()) {
            return Optional.empty();
        }
        String contact = recoveryContact.trim();
        return findByUsernameOrEmail(accountIdentifier).filter(acc -> {
            boolean emailMatch = acc.getEmail() != null && acc.getEmail().trim().equalsIgnoreCase(contact);
            boolean phoneMatch = acc.getPhoneNumber() != null
                    && acc.getPhoneNumber().replaceAll("\\s+", "").equals(contact.replaceAll("\\s+", ""));
            return emailMatch || phoneMatch;
        });
    }

    public Optional<Account> getAccountById(String accountId) {
        return accountRepository.findById(accountId);
    }

    public List<Account> getAllAccounts() {
        return accountRepository.findAll();
    }

    /** Tìm kiếm & lọc tài khoản theo keyword / role / status (Architecture Handbook Bảng 4). */
    public List<Account> searchAccounts(String keyword, String role, String status) {
        String kw = (keyword == null || keyword.isBlank()) ? null : keyword.trim().toLowerCase();
        String roleFilter = (role == null || role.isBlank() || "ALL".equalsIgnoreCase(role)) ? null : role.trim();
        String statusFilter = (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) ? null : status.trim();
        return accountRepository.findAll().stream()
                .filter(a -> roleFilter == null || roleFilter.equalsIgnoreCase(a.getRole()))
                .filter(a -> statusFilter == null || statusFilter.equalsIgnoreCase(a.getStatus()))
                .filter(a -> kw == null
                        || (a.getUsername() != null && a.getUsername().toLowerCase().contains(kw))
                        || (a.getFullName() != null && a.getFullName().toLowerCase().contains(kw))
                        || (a.getEmail() != null && a.getEmail().toLowerCase().contains(kw))
                        || (a.getPhoneNumber() != null && a.getPhoneNumber().toLowerCase().contains(kw)))
                .toList();
    }

    @Transactional
    public Account insert(Account account) {
        return accountRepository.save(account);
    }

    @Transactional
    public Account saveAccount(Account account) {
        return accountRepository.saveAndFlush(account);
    }

    /** Phương thức chuẩn Architecture Handbook Bảng 4 (UserDB.update). */
    @Transactional
    public Account update(Account account) {
        return accountRepository.saveAndFlush(account);
    }

    @Transactional(readOnly = true)
    public Optional<Volunteer> getVolunteerById(String accountId) {
        return retrieve(Volunteer.class, accountId);
    }

    @Transactional(readOnly = true)
    public Optional<Beneficiary> getBeneficiaryById(String accountId) {
        return retrieve(Beneficiary.class, accountId);
    }

    @Transactional
    public Volunteer saveVolunteer(Volunteer volunteer) {
        return update(volunteer);
    }

    @Transactional
    public Beneficiary saveBeneficiary(Beneficiary beneficiary) {
        return update(beneficiary);
    }

    public Optional<Volunteer> getVolunteerById(String volunteerId) {
        return retrieve(Volunteer.class, volunteerId);
    }

    public Optional<Beneficiary> getBeneficiaryById(String beneficiaryId) {
        return retrieve(Beneficiary.class, beneficiaryId);
    }

    /** Bảo đảm bản ghi mở rộng Volunteer tồn tại trước khi tham chiếu khóa ngoại (fk_vreg_volunteer). */
    @Transactional
    public Volunteer ensureVolunteerProfile(String accountId) {
        return retrieve(Volunteer.class, accountId)
                .orElseGet(() -> update(Volunteer.builder().volunteerId(accountId).build()));
    }

    /** Bảo đảm bản ghi mở rộng Beneficiary tồn tại trước khi tham chiếu khóa ngoại (fk_sreq_beneficiary). */
    @Transactional
    public Beneficiary ensureBeneficiaryProfile(String accountId) {
        return retrieve(Beneficiary.class, accountId)
                .orElseGet(() -> update(Beneficiary.builder().beneficiaryId(accountId).build()));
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
