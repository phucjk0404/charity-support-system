package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.user.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, String> {
    List<Notification> findByRecipientAccountIdOrderByCreatedAtDesc(String recipientAccountId);
    List<Notification> findByDeliveryStatus(String deliveryStatus);
}
