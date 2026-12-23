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
 * RuntimeConcurrencyConfig — Cấu hình các nhóm luồng thực thi thực tế của hệ thống:
 * - ApplicationServerProcess: RequestWorkerThread (Tomcat server.tomcat.threads trong application.yml)
 * - NotificationWorkerProcess:
 *   1. NotificationWorker (1) — bean "notificationWorkerExecutor" (đơn luồng tuần tự, pool = 1)
 *   2. RetryJob (1)           — bean "retryJobScheduler" (đơn luồng định kỳ, pool = 1)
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

    @Override
    public Executor getAsyncExecutor() {
        return notificationWorkerExecutor();
    }

    @Override
    public void configureTasks(ScheduledTaskRegistrar taskRegistrar) {
        TaskScheduler scheduler = retryJobScheduler();
        taskRegistrar.setTaskScheduler(scheduler);
    }
}
