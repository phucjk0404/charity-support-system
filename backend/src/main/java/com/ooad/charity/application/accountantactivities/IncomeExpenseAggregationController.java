package com.ooad.charity.application.accountantactivities;

import com.ooad.charity.application.accountantactivities.dto.AggregatedExpenseItemDTO;
import com.ooad.charity.application.accountantactivities.dto.IncomeExpenseAggregationDTO;
import com.ooad.charity.application.accountantactivities.dto.RecordExpenseRequest;
import com.ooad.charity.application.accountantactivities.service.IncomeExpenseAggregationService;
import com.ooad.charity.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * IncomeExpenseAggregationController — Application::AccountantActivities (UC 2.20: Tổng hợp dữ liệu thu, chi).
 * Phân quyền: Chỉ Nhân viên kế toán (ACCOUNTANT).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/finance/aggregation")
@PreAuthorize("hasRole('ACCOUNTANT')")
@RequiredArgsConstructor
public class IncomeExpenseAggregationController {

    private final IncomeExpenseAggregationService aggregationService;

    @GetMapping
    public ApiResponse<IncomeExpenseAggregationDTO> aggregate(
            @RequestParam(required = false) String campaignId,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate
    ) {
        return ApiResponse.ok(aggregationService.aggregate(campaignId, fromDate, toDate));
    }

    @GetMapping("/expenses")
    public ApiResponse<List<AggregatedExpenseItemDTO>> listExpenses(
            @RequestParam(required = false) String campaignId,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate
    ) {
        return ApiResponse.ok(aggregationService.listExpenses(campaignId, fromDate, toDate));
    }

    @PostMapping("/expenses")
    public ApiResponse<AggregatedExpenseItemDTO> recordExpense(
            Authentication auth,
            @Valid @RequestBody RecordExpenseRequest req
    ) {
        return ApiResponse.ok("Đã ghi nhận khoản chi thành công.",
                aggregationService.recordExpense(auth.getName(), req));
    }
}
