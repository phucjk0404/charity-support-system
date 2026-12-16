package com.ooad.charity.application.adminactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * CloseCampaignRequest — Tùy chọn trạng thái kết thúc (CLOSED mặc định hoặc COMPLETED).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CloseCampaignRequest {
    /** Giá trị hợp lệ: CLOSED (mặc định) hoặc COMPLETED. */
    private String status;
}
