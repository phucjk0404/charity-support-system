package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Notification>> getMyNotifications(Authentication auth) {
        return ApiResponse.ok(userDB.getNotificationsByRecipient(auth.getName()));
    }
}
