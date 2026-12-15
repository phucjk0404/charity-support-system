package com.ooad.charity.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.AsyncConfigurer;
import org.springframework.scheduling.annotation.SchedulingConfigurer;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.scheduling.config.ScheduledTaskRegistrar;

import java.util.concurrent.Executor;

/**
 * RuntimeConcurrencyConfig — Cấu hình 8 luồng thực thi đồng thời khớp 1-1 với
 * tài liệu Describe the Run-time Architecture (Mục 3.2, Bảng 2) & Architecture Handbook (Mục 4.1):
 *
 * ApplicationServerProcess (charity-api.jar):
 *   1. RequestWorkerThread (1..*)  — cấu hình qua server.tomcat.threads trong application.yml
 *   2. DonationThread (0..*)       — bean "donationExecutor"
 *   3. PaymentThread (0..*)        — bean "paymentExecutor"
 *   4. ReviewVolunteerThread (0..*)— bean "reviewVolunteerExecutor"
 *   5. ReviewSupportThread (0..*)  — bean "reviewSupportExecutor"
 *   6. AggregationThread (0..*)    — bean "aggregationExecutor"
 *
 * NotificationWorkerProcess (notification-worker.jar — Singleton):
 *   7. NotificationWorker (1)      — bean "notificationWorkerExecutor" (đơn luồng tuần tự, pool = 1)
 *   8. RetryJob (1)                — bean "retryJobScheduler" (đơn luồng định kỳ, pool = 1)
 */
@Configuration
public class RuntimeConcurrencyConfig implements AsyncConfigurer, SchedulingConfigurer {

    @Bean(name = "notificationWorkerExecutor")
    public ThreadPoolTaskExecutor notificationWorkerExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("NotificationWorker-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(15);
        executor.initialize();
        return executor;
    }

    @Bean(name = "retryJobScheduler")
    public ThreadPoolTaskScheduler retryJobScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(1);
        scheduler.setThreadNamePrefix("RetryJob-");
        scheduler.setWaitForTasksToCompleteOnShutdown(true);
        scheduler.setAwaitTerminationSeconds(15);
        scheduler.initialize();
        return scheduler;
    }

    @Bean(name = "donationExecutor")
    public ThreadPoolTaskExecutor donationExecutor() {
        return buildWorkerPool("DonationThread-", 2, 16, 200);
    }

    @Bean(name = "paymentExecutor")
    public ThreadPoolTaskExecutor paymentExecutor() {
        return buildWorkerPool("PaymentThread-", 2, 16, 200);
    }

    @Bean(name = "reviewVolunteerExecutor")
    public ThreadPoolTaskExecutor reviewVolunteerExecutor() {
        return buildWorkerPool("ReviewVolunteerThread-", 1, 8, 100);
    }

    @Bean(name = "reviewSupportExecutor")
    public ThreadPoolTaskExecutor reviewSupportExecutor() {
        return buildWorkerPool("ReviewSupportThread-", 1, 8, 100);
    }

    @Bean(name = "aggregationExecutor")
    public ThreadPoolTaskExecutor aggregationExecutor() {
        return buildWorkerPool("AggregationThread-", 2, 8, 100);
    }

    @Override
    public Executor getAsyncExecutor() {
        return notificationWorkerExecutor();
    }

    @Override
    public void configureTasks(ScheduledTaskRegistrar taskRegistrar) {
        TaskScheduler scheduler = retryJobScheduler();
        taskRegistrar.setTaskScheduler(scheduler);
    }

    private ThreadPoolTaskExecutor buildWorkerPool(String prefix, int core, int max, int queueCapacity) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(core);
        executor.setMaxPoolSize(max);
        executor.setQueueCapacity(queueCapacity);
        executor.setThreadNamePrefix(prefix);
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(15);
        executor.initialize();
        return executor;
    }
}
