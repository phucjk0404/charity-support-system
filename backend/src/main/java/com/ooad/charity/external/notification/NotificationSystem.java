package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.repo.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * «subsystem» NotificationSystem — Gửi email qua SMTP/Mailpit (Architecture Handbook Mục 2.3.5).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationSystem implements INotificationSystem {

    private final JavaMailSender mailSender;
    private final NotificationRepository notificationRepository;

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
            return true;
        } catch (Exception ex) {
            log.warn("[NotificationSystem] Failed to send email to {}, will mark PENDING_RETRY: {}",
                    account.getEmail(), ex.getMessage());
            return false;
        }
    }

    @Override
    public String getDeliveryStatus(String notificationId) {
        return notificationRepository.findById(notificationId)
                .map(Notification::getDeliveryStatus)
                .orElse("NOT_FOUND");
    }
}
