package com.ooad.charity.config;

import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.external.notification.NotificationWorker;
import com.ooad.charity.utilities.RetryJob;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Smoke test chứng minh tiến trình độc lập NotificationWorkerProcess (profile "worker",
 * web-application-type=none, tương ứng notification-worker.jar trong AS03 Distribution & Run-time Architecture)
 * khởi động sạch không cần Servlet Web container và nạp đủ NotificationQueue, NotificationWorker, RetryJob, NotificationSystem.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles({"h2", "worker"})
class WorkerProfileSmokeTest {

    @Autowired
    private ApplicationContext context;

    @Autowired
    private NotificationQueue notificationQueue;

    @Autowired
    private NotificationWorker notificationWorker;

    @Autowired
    private RetryJob retryJob;

    @Autowired
    private INotificationSystem notificationSystem;

    @Test
    void workerProfile_bootsWithoutWebServerAndWiresNotificationWorkerProcessComponents() {
        assertThat(notificationQueue).isNotNull();
        assertThat(notificationWorker).isNotNull();
        assertThat(retryJob).isNotNull();
        assertThat(notificationSystem).isNotNull();
        assertThat(context.containsBean("securityFilterChain")).isFalse();
    }
}
