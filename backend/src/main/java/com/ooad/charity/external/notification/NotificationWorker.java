package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * NotificationWorker — Luồng đơn tuần tự NotificationWorker (1) trong NotificationWorkerProcess
 * (Describe the Run-time Architecture Mục 3.2 & Architecture Handbook Mục 2.3.6).
 * Chỉ truy xuất dữ liệu qua UserDB (tuân thủ 19 quan hệ phụ thuộc 1 chiều trong Distribution Architecture).
 */
@Component
@RequiredArgsConstructor
public class NotificationWorker {

    private final UserDB userDB;
    private final INotificationSystem notificationSystem;

    @Async("notificationWorkerExecutor")
    public void dispatchAsync(Notification notification) {
        Notification managed = userDB.getNotificationById(notification.getNotificationId())
                .orElse(notification);

        userDB.getAccountById(managed.getRecipientAccountId()).ifPresent(account -> {
            boolean sent = notificationSystem.sendNotification(account, managed);
            if (sent) {
                managed.setDeliveryStatus("SENT");
                managed.setSentAt(LocalDateTime.now());
            } else {
                managed.setDeliveryStatus("PENDING_RETRY");
            }
            userDB.saveNotification(managed);
        });
    }
}
