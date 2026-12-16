package com.ooad.charity.application.adminactivities;

import com.ooad.charity.application.adminactivities.dto.AdminCampaignDetailDTO;
import com.ooad.charity.application.adminactivities.dto.AdminCampaignSummaryDTO;
import com.ooad.charity.application.adminactivities.dto.CloseCampaignRequest;
import com.ooad.charity.application.adminactivities.dto.CreateCampaignRequest;
import com.ooad.charity.application.adminactivities.dto.UpdateCampaignRequest;
import com.ooad.charity.application.adminactivities.service.CampaignManagementService;
import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.domain.campaign.Campaign;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * CampaignController — Application::AdminActivities (UC 2.16: Quản lý chiến dịch).
 * Phân quyền: Chỉ Quản trị viên (ADMIN). Không cung cấp thao tác xóa chiến dịch.
 * Sở hữu: Mảng 2.
 */
@RestController
@RequestMapping("/api/admin/campaigns")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class CampaignController {

    private final CampaignManagementService campaignManagementService;

    @GetMapping
    public ApiResponse<List<AdminCampaignSummaryDTO>> listCampaigns(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(campaignManagementService.listCampaigns(keyword, category, status));
    }

    @GetMapping("/{campaignId}")
    public ApiResponse<AdminCampaignDetailDTO> getCampaignDetail(@PathVariable String campaignId) {
        return ApiResponse.ok(campaignManagementService.getCampaignDetail(campaignId));
    }

    @PostMapping
    public ApiResponse<Campaign> createCampaign(
            Authentication auth,
            @Valid @RequestBody CreateCampaignRequest payload
    ) {
        Campaign saved = campaignManagementService.createCampaign(auth.getName(), payload);
        return ApiResponse.ok("Tạo chiến dịch mới thành công.", saved);
    }

    @PutMapping("/{campaignId}")
    public ApiResponse<Campaign> updateCampaign(
            Authentication auth,
            @PathVariable String campaignId,
            @Valid @RequestBody UpdateCampaignRequest patch
    ) {
        Campaign saved = campaignManagementService.updateCampaign(auth.getName(), campaignId, patch);
        return ApiResponse.ok("Cập nhật chiến dịch thành công.", saved);
    }

    @PostMapping("/{campaignId}/close")
    public ApiResponse<Campaign> closeCampaign(
            Authentication auth,
            @PathVariable String campaignId,
            @RequestBody(required = false) CloseCampaignRequest req
    ) {
        Campaign saved = campaignManagementService.closeCampaign(auth.getName(), campaignId, req);
        String msg = "COMPLETED".equalsIgnoreCase(saved.getStatus())
                ? "Đã đánh dấu hoàn thành chiến dịch."
                : "Đã đóng chiến dịch.";
        return ApiResponse.ok(msg, saved);
    }
}
