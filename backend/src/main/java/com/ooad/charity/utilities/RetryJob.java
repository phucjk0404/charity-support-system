package com.ooad.charity.utilities;

import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.external.notification.NotificationWorker;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * RetryJob — Business Services::Utilities (Identify Design Elements Bảng 3,
 * Architecture Handbook Mục 2.3.6 & Describe the Run-time Architecture Mục 3.2).
 *
 * Chạy trên luồng định kỳ đơn RetryJob (1) trong NotificationWorkerProcess (chỉ kích hoạt khi
 * app.runtime.worker-enabled=true). Áp dụng giãn cách lũy tiến (exponential backoff) cho các
 * thông báo/giao dịch PENDING_RETRY và ghi nhật ký kiểm toán qua AuditLogger.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.runtime.worker-enabled", havingValue = "true", matchIfMissing = true)
public class RetryJob {

    private static final long BASE_BACKOFF_SECONDS = 60L;
    private static final long MAX_BACKOFF_SECONDS = 960L; // 16 phút

    private final UserDB userDB;
    private final CampaignDB campaignDB;
    private final NotificationWorker notificationWorker;
    private final IPaymentSystem paymentSystem;
    private final AuditLogger auditLogger;
    private final TransactionTemplate transactionTemplate;

    private final Map<String, BackoffState> backoffTracker = new ConcurrentHashMap<>();

    @Scheduled(fixedDelayString = "${app.runtime.retry-poll-ms:60000}")
    public void retryPendingNotifications() {
        List<Notification> pending = userDB.findPendingRetryNotifications();
        cleanupResolvedEntries("NOTI:", pending.stream()
                .map(Notification::getNotificationId)
                .collect(Collectors.toSet()));

        if (pending.isEmpty()) {
            return;
        }

        Instant now = Instant.now();
        int dispatched = 0;
        for (Notification item : pending) {
            String key = "NOTI:" + item.getNotificationId();
            if (!isDueForRetry(key, now)) {
                continue;
            }
            recordAttempt(key, now);
            dispatched++;
            auditLogger.log("SYSTEM_RETRY_JOB", "RETRY_NOTIFICATION", item.getNotificationId(),
                    "attempt=" + backoffTracker.get(key).attempts());
            notificationWorker.dispatchAsync(item);
        }

        if (dispatched > 0) {
            log.info("[RetryJob] Dispatched {}/{} PENDING_RETRY notifications", dispatched, pending.size());
        }
    }

    @Scheduled(fixedDelayString = "${app.runtime.retry-poll-ms:60000}")
    public void retryPendingPaymentTransactions() {
        List<PaymentTransaction> pendingTxns = campaignDB.findPendingRetryTransactions();
        cleanupResolvedEntries("TXN:", pendingTxns.stream()
                .map(PaymentTransaction::getTransactionId)
                .collect(Collectors.toSet()));

        if (pendingTxns.isEmpty()) {
            return;
        }

        Instant now = Instant.now();
        for (PaymentTransaction tx : pendingTxns) {
            String key = "TXN:" + tx.getTransactionId();
            if (!isDueForRetry(key, now)) {
                continue;
            }
            recordAttempt(key, now);
            String gatewayStatus = paymentSystem.queryTransactionStatus(tx.getTransactionId());
            if ("SUCCESS".equalsIgnoreCase(gatewayStatus) || "FAILED".equalsIgnoreCase(gatewayStatus)) {
                reconcileTransactionStatus(tx.getTransactionId(), gatewayStatus.toUpperCase());
            }
            auditLogger.log("SYSTEM_RETRY_JOB", "RECONCILE_PAYMENT", tx.getTransactionId(),
                    "attempt=" + backoffTracker.get(key).attempts() + ", queriedStatus=" + gatewayStatus);
            log.info("[RetryJob] Reconciled PENDING_RETRY payment txnId={} -> status={}",
                    tx.getTransactionId(), gatewayStatus);
        }
    }

    private void reconcileTransactionStatus(String transactionId, String targetStatus) {
        transactionTemplate.executeWithoutResult(status -> {
            PaymentTransaction current = campaignDB.getPaymentTransaction(transactionId).orElse(null);
            if (current == null || !"PENDING_RETRY".equalsIgnoreCase(current.getPaymentStatus())) {
                return;
            }
            current.setPaymentStatus(targetStatus);
            current.setUpdatedAt(LocalDateTime.now());
            campaignDB.savePaymentTransaction(current);

            if ("SUCCESS".equalsIgnoreCase(targetStatus)) {
                campaignDB.findDonationByTransactionId(transactionId).ifPresent(donation -> {
                    if (!donation.isConfirmed()) {
                        donation.setConfirmed(true);
                        campaignDB.saveDonation(donation);
                        campaignDB.getCampaignById(donation.getCampaignId()).ifPresent(campaign -> {
                            campaign.setCollectedAmount(campaign.getCollectedAmount().add(current.getAmount()));
                            campaignDB.save(campaign);
                        });
                    }
                });
            }
        });
    }

    private boolean isDueForRetry(String key, Instant now) {
        BackoffState state = backoffTracker.get(key);
        return state == null || !state.nextEligibleAt().isAfter(now);
    }

    private void recordAttempt(String key, Instant now) {
        backoffTracker.compute(key, (k, prev) -> {
            int nextAttempts = prev == null ? 1 : prev.attempts() + 1;
            long delaySec = Math.min(BASE_BACKOFF_SECONDS * (1L << Math.min(nextAttempts - 1, 4)), MAX_BACKOFF_SECONDS);
            return new BackoffState(nextAttempts, now.plusSeconds(delaySec));
        });
    }

    private void cleanupResolvedEntries(String prefix, Set<String> activeIds) {
        backoffTracker.keySet().removeIf(k -> k.startsWith(prefix) && !activeIds.contains(k.substring(prefix.length())));
    }

    private record BackoffState(int attempts, Instant nextEligibleAt) {
    }
}
