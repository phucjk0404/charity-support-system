package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * NotificationQueue — Hàng đợi thông điệp bền vững giữa ApplicationServerProcess (ReviewVolunteerThread,
 * ReviewSupportThread) và NotificationWorkerProcess (Architecture Handbook Mục 2.3.6).
 *
 * - Khi chạy gộp (app.runtime.worker-enabled=true, mặc định dev local): đẩy sang NotificationWorker (@Async)
 *   CHỈ SAU KHI giao dịch CSDL bên ngoài đã commit để tránh race condition @Transactional + @Async.
 * - Khi tách 2 tiến trình (profile "api": worker-enabled=false): chỉ lưu bền vững bản ghi PENDING_RETRY
 *   vào bảng notification để tiến trình độc lập NotificationWorkerProcess (profile "worker") tự rút và gửi.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationQueue {

    private final UserDB userDB;
    private final NotificationWorker notificationWorker;

    @Value("${app.runtime.worker-enabled:true}")
    private boolean workerEnabled;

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

        if (!workerEnabled) {
            log.info("[NotificationQueue] Queued durable notification {} for standalone NotificationWorkerProcess",
                    saved.getNotificationId());
            return saved;
        }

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
