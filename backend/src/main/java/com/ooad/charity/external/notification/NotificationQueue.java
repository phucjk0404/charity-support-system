package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * NotificationQueue — Hàng đợi thông điệp bền vững giữa ReviewProcess và NotificationProcess
 * (Architecture Handbook Mục 2.3.6). Đẩy sang NotificationWorker (@Async) CHỈ SAU KHI
 * giao dịch CSDL bên ngoài đã commit để tránh race condition @Transactional + @Async.
 */
@Component
@RequiredArgsConstructor
public class NotificationQueue {

    private final UserDB userDB;
    private final NotificationWorker notificationWorker;

    public Notification enqueueReviewResult(String recipientAccountId, String title, String content) {
        Notification notification = Notification.builder()
                .notificationId("NOTI-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .recipientAccountId(recipientAccountId)
                .title(title)
                .content(content)
                .createdAt(LocalDateTime.now())
                .deliveryStatus("PENDING_RETRY")
                .build();
        Notification saved = userDB.saveNotification(notification);

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    notificationWorker.dispatchAsync(saved);
                }
            });
        } else {
            notificationWorker.dispatchAsync(saved);
        }
        return saved;
    }
}
