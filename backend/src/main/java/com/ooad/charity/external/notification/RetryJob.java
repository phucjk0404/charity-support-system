package com.ooad.charity.external.notification;

import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * RetryJob — Tác vụ định kỳ gửi lại các thông báo ở trạng thái PENDING_RETRY (Architecture Handbook Mục 2.3.6).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RetryJob {

    private final UserDB userDB;
    private final NotificationWorker notificationWorker;

    @Scheduled(fixedDelayString = "60000")
    public void retryPendingNotifications() {
        List<Notification> pending = userDB.findPendingRetryNotifications();
        if (!pending.isEmpty()) {
            log.info("[RetryJob] Retrying {} PENDING_RETRY notifications", pending.size());
            pending.forEach(notificationWorker::dispatchAsync);
        }
    }
}
