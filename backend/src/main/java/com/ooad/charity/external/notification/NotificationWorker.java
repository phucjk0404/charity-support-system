package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * NotificationWorker — Xử lý gửi thông báo bất đồng bộ (NotificationProcess).
 */
@Component
@RequiredArgsConstructor
public class NotificationWorker {

    private final UserDB userDB;
    private final INotificationSystem notificationSystem;

    @Async
    public void dispatchAsync(Notification notification) {
        userDB.getAccountById(notification.getRecipientAccountId()).ifPresent(account -> {
            boolean sent = notificationSystem.sendNotification(account, notification);
            if (sent) {
                notification.setDeliveryStatus("SENT");
                notification.setSentAt(LocalDateTime.now());
            } else {
                notification.setDeliveryStatus("PENDING_RETRY");
            }
            userDB.saveNotification(notification);
        });
    }
}
