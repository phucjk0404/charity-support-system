package com.ooad.charity.application.useractivities;

import com.ooad.charity.application.useractivities.dto.CampaignDetailDTO;
import com.ooad.charity.application.useractivities.dto.CampaignOverviewStatsDTO;
import com.ooad.charity.application.useractivities.dto.CampaignSummaryDTO;
import com.ooad.charity.application.useractivities.service.CampaignLookupService;
import com.ooad.charity.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * CampaignLookupController — Application::UserActivities (UC 2.4: Tra cứu chiến dịch).
 * Công khai cho mọi người dùng (không yêu cầu đăng nhập).
 * Sở hữu: Mảng 2.
 */
@RestController
@RequestMapping("/api/campaigns")
@RequiredArgsConstructor
public class CampaignLookupController {

    private final CampaignLookupService campaignLookupService;

    @GetMapping
    public ApiResponse<List<CampaignSummaryDTO>> searchCampaigns(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(campaignLookupService.searchCampaigns(keyword, category, status));
    }

    @GetMapping("/overview")
    public ApiResponse<CampaignOverviewStatsDTO> getOverviewStats() {
        return ApiResponse.ok(campaignLookupService.getOverviewStats());
    }

    @GetMapping("/categories")
    public ApiResponse<List<String>> getCategories() {
        return ApiResponse.ok(campaignLookupService.getCategories());
    }

    @GetMapping("/{campaignId}")
    public ApiResponse<CampaignDetailDTO> getCampaignDetail(@PathVariable String campaignId) {
        return ApiResponse.ok(campaignLookupService.getCampaignDetail(campaignId));
    }
}
