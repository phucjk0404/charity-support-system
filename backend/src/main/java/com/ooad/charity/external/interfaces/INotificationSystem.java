package com.ooad.charity.external.interfaces;

import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Notification;

/**
 * INotificationSystem — Giao diện tới Dịch vụ thông báo Email/SMS (Identify Design Elements Mục 2.2).
 */
public interface INotificationSystem {

    boolean sendNotification(Account account, Notification notification);

    String getDeliveryStatus(String notificationId);
}
