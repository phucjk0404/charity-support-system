package com.ooad.charity.external.interfaces;

import com.ooad.charity.domain.campaign.PaymentTransaction;

import java.math.BigDecimal;

/**
 * IPaymentSystem — Giao diện tới Cổng thanh toán trực tuyến (Identify Design Elements Mục 2.1).
 */
public interface IPaymentSystem {

    /** Gửi yêu cầu khởi tạo phiên thanh toán / chuỗi VietQR. */
    String sendPaymentRequest(String transactionId, BigDecimal amount);

    /** Xác thực chữ ký HMAC-SHA256 từ cổng thanh toán bao gồm cả trạng thái giao dịch (chống giả mạo & timing attack). */
    boolean verifyCallbackSignature(String transactionId, BigDecimal amount, String status, String signature);

    /** Tiếp nhận phản hồi dạng chuỗi JSON thô theo đúng chữ ký UML (Identify Design Elements Mục 2.1.2). */
    PaymentTransaction handlePaymentCallback(String callbackData);

    /** Tiếp nhận và xác thực chữ ký phản hồi kết quả thanh toán (Webhook đã ánh xạ DTO). */
    PaymentTransaction handlePaymentCallback(String transactionId, BigDecimal amount, String status, String signature);

    /** Truy vấn trạng thái giao dịch từ phía Cổng thanh toán (dùng cho RetryJob). */
    String queryTransactionStatus(String transactionId);

    /** Ghi nhận trạng thái trên cổng thanh toán giả lập (phục vụ môi trường dev/demo và kiểm thử đối soát). */
    void recordSimulatedGatewayStatus(String transactionId, String status);
}
