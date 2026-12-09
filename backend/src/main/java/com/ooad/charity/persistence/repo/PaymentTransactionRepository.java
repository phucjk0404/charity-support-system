package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.campaign.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, String> {
    List<PaymentTransaction> findByPaymentStatus(String paymentStatus);
}
