package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.external.notification.NotificationWorker;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.persistence.repo.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * NotifyReviewResultController — Application::AdminActivities (UC 2.19: Thông báo kết quả xét duyệt).
 * Sở hữu: Mảng 4.
 */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotifyReviewResultController {

    private final UserDB userDB;
    private final NotificationRepository notificationRepository;
    private final NotificationQueue notificationQueue;
    private final NotificationWorker notificationWorker;

    /** Dựng nội dung thông báo kết quả xét duyệt (khớp biểu đồ lớp 2.19). */
    public String buildReviewMessage(String campaignName, boolean approved, String rejectionReason) {
        if (approved) {
            return String.format(
                    "Chúc mừng! Đơn đăng ký tham gia chiến dịch \"%s\" của bạn đã được Quản trị viên chấp thuận. "
                            + "Vui lòng kiểm tra mục Lịch sử tham gia để theo dõi lịch hoạt động.",
                    campaignName
            );
        }
        return String.format(
                "Đơn đăng ký tham gia chiến dịch \"%s\" của bạn chưa được chấp thuận. Lý do: %s.",
                campaignName,
                (rejectionReason == null || rejectionReason.isBlank()) ? "Không phù hợp yêu cầu" : rejectionReason
        );
    }

    /** Đẩy thông báo vào hàng đợi bất đồng bộ NotificationQueue (khớp biểu đồ lớp 2.19). */
    public Notification notifyReviewResult(
            String recipientAccountId,
            String campaignName,
            boolean approved,
            String rejectionReason
    ) {
        String title = approved
                ? "Đơn đăng ký tình nguyện viên đã được chấp thuận"
                : "Đơn đăng ký tình nguyện viên chưa được chấp thuận";
        String content = buildReviewMessage(campaignName, approved, rejectionReason);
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
        return ApiResponse.ok(notificationRepository.findAll());
    }

    @GetMapping("/pending-retry")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<Notification>> getPendingRetryNotifications() {
        return ApiResponse.ok(userDB.findPendingRetryNotifications());
    }

    @PostMapping("/{notificationId}/retry")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Notification> retryNotification(@PathVariable String notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo."));
        notificationWorker.dispatchAsync(notification);
        return ApiResponse.ok("Đã kích hoạt gửi lại thông báo.", notification);
    }
}
