package com.ooad.charity.application.beneficiaryactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.persistence.SupportDB;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * ListSupportRequestsController — Application::BeneficiaryActivities (UC 2.11: Xem DS đăng ký nhận hỗ trợ).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class ListSupportRequestsController {

    private final SupportDB supportDB;

    @GetMapping("/requests/my")
    @PreAuthorize("hasRole('BENEFICIARY')")
    public ApiResponse<List<SupportRequest>> mySupportRequests(Authentication auth) {
        return ApiResponse.ok(supportDB.getRequestsByBeneficiary(auth.getName()));
    }
}
