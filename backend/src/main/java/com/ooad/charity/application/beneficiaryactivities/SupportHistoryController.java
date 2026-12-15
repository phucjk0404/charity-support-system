package com.ooad.charity.application.beneficiaryactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.persistence.SupportDB;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * SupportHistoryController — Application::BeneficiaryActivities (UC 2.12: Xem lịch sử nhận hỗ trợ).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class SupportHistoryController {

    private final SupportDB supportDB;

    @GetMapping("/history/my")
    @PreAuthorize("hasRole('BENEFICIARY')")
    public ApiResponse<List<SupportReceipt>> mySupportHistory(Authentication auth) {
        // AS01 Mục 3.12.3: chỉ hiển thị chứng từ hỗ trợ thuộc các hồ sơ đã được Quản trị viên duyệt (APPROVED)
        Set<String> approvedRequestIds = supportDB.getRequestsByBeneficiary(auth.getName()).stream()
                .filter(r -> "APPROVED".equalsIgnoreCase(r.getReviewStatus()))
                .map(SupportRequest::getRequestId)
                .collect(Collectors.toSet());
        List<SupportReceipt> receipts = supportDB.getAllReceipts().stream()
                .filter(r -> approvedRequestIds.contains(r.getRequestId()))
                .toList();
        return ApiResponse.ok(receipts);
    }
}
