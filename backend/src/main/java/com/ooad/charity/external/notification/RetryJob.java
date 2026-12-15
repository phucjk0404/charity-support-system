package com.ooad.charity.external.notification;

import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * RetryJob — Tác vụ định kỳ xử lý lại các thông báo và giao dịch ở trạng thái PENDING_RETRY
 * (Architecture Handbook Mục 2.3.6).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RetryJob {

    private final UserDB userDB;
    private final CampaignDB campaignDB;
    private final NotificationWorker notificationWorker;
    private final IPaymentSystem paymentSystem;

    @Scheduled(fixedDelayString = "60000")
    public void retryPendingNotifications() {
        List<Notification> pending = userDB.findPendingRetryNotifications();
        if (!pending.isEmpty()) {
            log.info("[RetryJob] Retrying {} PENDING_RETRY notifications", pending.size());
            pending.forEach(notificationWorker::dispatchAsync);
        }
    }

    @Scheduled(fixedDelayString = "60000")
    public void retryPendingPaymentTransactions() {
        List<PaymentTransaction> pendingTxns = campaignDB.findPendingRetryTransactions();
        if (!pendingTxns.isEmpty()) {
            log.info("[RetryJob] Reconciling {} PENDING_RETRY payment transactions", pendingTxns.size());
            for (PaymentTransaction tx : pendingTxns) {
                String currentStatus = paymentSystem.queryTransactionStatus(tx.getTransactionId());
                log.debug("[RetryJob] Payment txnId={} queried status={}", tx.getTransactionId(), currentStatus);
            }
        }
    }
}
