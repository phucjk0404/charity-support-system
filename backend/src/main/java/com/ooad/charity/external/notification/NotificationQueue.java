package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * NotificationQueue — Hàng đợi thông điệp bền vững giữa ReviewProcess và NotificationProcess
 * (Architecture Handbook Mục 2.3.6). Mảng 4 (UC 2.15) và Mảng 5 (UC 2.14) gọi chung interface này.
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
        notificationWorker.dispatchAsync(saved);
        return saved;
    }
}
