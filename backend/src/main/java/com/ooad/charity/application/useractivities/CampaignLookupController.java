package com.ooad.charity.application.useractivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.persistence.CampaignDB;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * CampaignLookupController — Application::UserActivities (UC 2.4: Tra cứu chiến dịch).
 * Sở hữu: Mảng 2.
 */
@RestController
@RequestMapping("/api/campaigns")
@RequiredArgsConstructor
public class CampaignLookupController {

    private final CampaignDB campaignDB;

    @GetMapping
    public ApiResponse<List<Campaign>> searchCampaigns(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(campaignDB.searchCampaigns(keyword, category, status));
    }

    @GetMapping("/{campaignId}")
    public ApiResponse<Campaign> getCampaignDetail(@PathVariable String campaignId) {
        Campaign campaign = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        return ApiResponse.ok(campaign);
    }
}
