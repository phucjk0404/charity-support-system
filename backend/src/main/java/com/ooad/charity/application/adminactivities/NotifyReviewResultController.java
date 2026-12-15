package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.external.notification.NotificationWorker;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * NotifyReviewResultController — Application::AdminActivities (UC 2.19: Thông báo kết quả xét duyệt).
 * Dùng chung cho cả UC 2.15 (Duyệt đăng ký tình nguyện viên) và UC 2.14 (Duyệt hồ sơ người thụ hưởng).
 * Chỉ truy xuất dữ liệu qua UserDB theo đúng 19 quan hệ phụ thuộc 1 chiều (Distribution Architecture).
 */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotifyReviewResultController {

    private final UserDB userDB;
    private final NotificationQueue notificationQueue;
    private final NotificationWorker notificationWorker;

    /** Dựng nội dung thông báo kết quả xét duyệt đăng ký tình nguyện (UC 2.15 + 2.19). */
    public String buildReviewMessage(String campaignName, boolean approved, String rejectionReason) {
        return buildReviewMessage("VOLUNTEER", campaignName, approved, rejectionReason);
    }

    /** Dựng nội dung thông báo kết quả xét duyệt dùng chung cho TNV (VOLUNTEER) và Người thụ hưởng (SUPPORT). */
    public String buildReviewMessage(String reviewType, String campaignName, boolean approved, String rejectionReason) {
        boolean isSupport = "SUPPORT".equalsIgnoreCase(reviewType);
        String subjectLabel = isSupport ? "Hồ sơ nhận hỗ trợ" : "Đơn đăng ký tham gia chiến dịch";
        if (approved) {
            String followUp = isSupport
                    ? "Vui lòng kiểm tra mục Lịch sử nhận hỗ trợ để theo dõi chứng từ và thời gian tiếp nhận."
                    : "Vui lòng kiểm tra mục Lịch sử tham gia để theo dõi lịch hoạt động.";
            return String.format(
                    "Chúc mừng! %s trong chiến dịch \"%s\" của bạn đã được Quản trị viên chấp thuận. %s",
                    subjectLabel, campaignName, followUp
            );
        }
        return String.format(
                "%s trong chiến dịch \"%s\" của bạn chưa được chấp thuận. Lý do: %s.",
                subjectLabel,
                campaignName,
                (rejectionReason == null || rejectionReason.isBlank()) ? "Không phù hợp yêu cầu" : rejectionReason
        );
    }

    /** Đẩy thông báo kết quả duyệt TNV vào hàng đợi bất đồng bộ NotificationQueue (UC 2.15 + 2.19). */
    public Notification notifyReviewResult(
            String recipientAccountId,
            String campaignName,
            boolean approved,
            String rejectionReason
    ) {
        String title = approved
                ? "Đơn đăng ký tình nguyện viên đã được chấp thuận"
                : "Đơn đăng ký tình nguyện viên chưa được chấp thuận";
        String content = buildReviewMessage("VOLUNTEER", campaignName, approved, rejectionReason);
        return notificationQueue.enqueueReviewResult(recipientAccountId, title, content);
    }

    /** Đẩy thông báo kết quả duyệt hồ sơ người thụ hưởng vào NotificationQueue (UC 2.14 + 2.19). */
    public Notification notifySupportReviewResult(
            String recipientAccountId,
            String campaignName,
            boolean approved,
            String rejectionReason
    ) {
        String title = approved
                ? "Hồ sơ nhận hỗ trợ đã được chấp thuận"
                : "Hồ sơ nhận hỗ trợ chưa được chấp thuận";
        String content = buildReviewMessage("SUPPORT", campaignName, approved, rejectionReason);
        return notificationQueue.enqueueReviewResult(recipientAccountId, title, content);
    }

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Notification>> getMyNotifications(Authentication auth) {
        return ApiResponse.ok(userDB.getNotificationsByRecipient(auth.getName()));
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<Notification>> getAllNotifications() {
        return ApiResponse.ok(userDB.getAllNotifications());
    }

    @GetMapping("/pending-retry")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<Notification>> getPendingRetryNotifications() {
        return ApiResponse.ok(userDB.findPendingRetryNotifications());
    }

    @PostMapping("/{notificationId}/retry")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Notification> retryNotification(@PathVariable String notificationId) {
        Notification notification = userDB.getNotificationById(notificationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo."));
        notificationWorker.dispatchAsync(notification);
        return ApiResponse.ok("Đã kích hoạt gửi lại thông báo.", notification);
    }
}
