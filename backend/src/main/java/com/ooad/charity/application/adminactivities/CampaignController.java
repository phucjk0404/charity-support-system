package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.security.AuditLogger;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * CampaignController — Application::AdminActivities (UC 2.16: Quản lý chiến dịch).
 * Sở hữu: Mảng 2.
 */
@RestController
@RequestMapping("/api/admin/campaigns")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class CampaignController {

    private final CampaignDB campaignDB;
    private final AuditLogger auditLogger;

    @PostMapping
    @Transactional
    public ApiResponse<Campaign> createCampaign(Authentication auth, @Valid @RequestBody Campaign payload) {
        if (payload.getCampaignId() == null || payload.getCampaignId().isBlank()) {
            payload.setCampaignId("CMP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        }
        if (payload.getCollectedAmount() == null) payload.setCollectedAmount(BigDecimal.ZERO);
        if (payload.getStatus() == null || payload.getStatus().isBlank()) payload.setStatus("OPEN");
        Campaign saved = campaignDB.save(payload);
        auditLogger.log(auth.getName(), "CREATE_CAMPAIGN", saved.getCampaignId(), saved.getCampaignName());
        return ApiResponse.ok("Tạo chiến dịch mới thành công.", saved);
    }

    @PutMapping("/{campaignId}")
    @Transactional
    public ApiResponse<Campaign> updateCampaign(
            Authentication auth,
            @PathVariable String campaignId,
            @RequestBody Campaign patch
    ) {
        Campaign existing = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        if (patch.getCampaignName() != null) existing.setCampaignName(patch.getCampaignName());
        if (patch.getCategory() != null) existing.setCategory(patch.getCategory());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getLocation() != null) existing.setLocation(patch.getLocation());
        if (patch.getTargetAmount() != null) existing.setTargetAmount(patch.getTargetAmount());
        if (patch.getMaxVolunteers() > 0) existing.setMaxVolunteers(patch.getMaxVolunteers());
        Campaign saved = campaignDB.save(existing);
        auditLogger.log(auth.getName(), "UPDATE_CAMPAIGN", campaignId, saved.getCampaignName());
        return ApiResponse.ok("Cập nhật chiến dịch thành công.", saved);
    }

    @PostMapping("/{campaignId}/close")
    @Transactional
    public ApiResponse<Campaign> closeCampaign(Authentication auth, @PathVariable String campaignId) {
        Campaign existing = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        existing.setStatus("CLOSED");
        existing.setAcceptingDonations(false);
        existing.setAcceptingVolunteers(false);
        existing.setAcceptingSupportRequests(false);
        Campaign saved = campaignDB.save(existing);
        auditLogger.log(auth.getName(), "CLOSE_CAMPAIGN", campaignId, "CLOSED");
        return ApiResponse.ok("Đã đóng chiến dịch.", saved);
    }
}
