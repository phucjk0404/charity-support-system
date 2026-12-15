package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * «subsystem» NotificationSystem — Hiện thực hóa INotificationSystem (Architecture Handbook Mục 2.3.5).
 * Gửi email qua SMTP/Mailpit và ghi vết kênh SMS đối tác nếu tài khoản có số điện thoại.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationSystem implements INotificationSystem {

    private final JavaMailSender mailSender;
    private final UserDB userDB;

    @Override
    public boolean sendNotification(Account account, Notification notification) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom("no-reply@ketnoiyeuthuong.vn");
            msg.setTo(account.getEmail());
            msg.setSubject(notification.getTitle());
            msg.setText(notification.getContent());
            mailSender.send(msg);
            log.info("[NotificationSystem] Sent email to {} (notiId={})", account.getEmail(), notification.getNotificationId());
            if (account.getPhoneNumber() != null && !account.getPhoneNumber().isBlank()) {
                log.info("[NotificationSystem] Dispatched SMS gateway payload to {} (notiId={})",
                        account.getPhoneNumber(), notification.getNotificationId());
            }
            return true;
        } catch (Exception ex) {
            log.warn("[NotificationSystem] Failed to send email to {}, will mark PENDING_RETRY: {}",
                    account.getEmail(), ex.getMessage());
            return false;
        }
    }

    @Override
    public String getDeliveryStatus(String notificationId) {
        return userDB.getNotificationById(notificationId)
                .map(Notification::getDeliveryStatus)
                .orElse("NOT_FOUND");
    }
}
