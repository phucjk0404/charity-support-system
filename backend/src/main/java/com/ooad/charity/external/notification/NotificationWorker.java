package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.persistence.repo.NotificationRepository;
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
    private final NotificationRepository notificationRepository;
    private final INotificationSystem notificationSystem;

    @Async
    public void dispatchAsync(Notification notification) {
        Notification managed = notificationRepository.findById(notification.getNotificationId())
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
