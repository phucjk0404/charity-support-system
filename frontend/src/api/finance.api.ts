import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { ApiEnvelope } from './auth.api';

// ==================== DTOs khớp 1-1 với Backend UC 2.17 & UC 2.20 ====================

export interface AggregatedDonationItemDTO {
  donationId: string;
  campaignId: string;
  campaignName: string;
  donorAccountId: string;
  donorName: string;
  transactionId: string;
  amount: number;
  message: string | null;
  donatedAt: string;
}

export interface AggregatedExpenseItemDTO {
  expenseId: string;
  campaignId: string;
  campaignName: string;
  amount: number;
  purpose: string;
  recordedAt: string;
  recordedBy: string;
  recordedByName: string;
}

export interface CampaignFinanceBreakdownDTO {
  campaignId: string;
  campaignName: string;
  totalIncome: number;
  totalExpense: number;
  balanceDifference: number;
  donationCount: number;
  expenseCount: number;
}

export interface IncomeExpenseAggregationDTO {
  campaignId: string;
  campaignScope: string;
  fromDate: string | null;
  toDate: string | null;
  campaignCount: number;
  totalIncome: number;
  totalExpense: number;
  balanceDifference: number;
  donationCount: number;
  expenseCount: number;
  hasData: boolean;
  campaignBreakdowns: CampaignFinanceBreakdownDTO[];
  donations: AggregatedDonationItemDTO[];
  expenses: AggregatedExpenseItemDTO[];
}

export interface FinancialReportSummaryDTO {
  reportId: string;
  campaignScope: string;
  fromDate: string;
  toDate: string;
  totalIncome: number;
  totalExpense: number;
  balanceDifference: number;
  createdAt: string;
  createdBy: string;
  createdByName: string;
  donationCount: number;
  expenseCount: number;
}

export interface FinancialReportDetailDTO extends FinancialReportSummaryDTO {
  donations: AggregatedDonationItemDTO[];
  expenses: AggregatedExpenseItemDTO[];
}

export interface RecordExpensePayload {
  campaignId: string;
  amount: number;
  purpose: string;
  recordedAt?: string;
}

export interface GenerateReportPayload {
  campaignId?: string;
  campaignScope?: string;
  fromDate: string;
  toDate: string;
}

export function extractFinanceApiError(
  err: unknown,
  fallback = 'Đã xảy ra lỗi khi kết nối dịch vụ tài chính.'
): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 403) {
      return 'Chỉ Nhân viên kế toán (ACCOUNTANT) mới có quyền thực hiện thao tác này.';
    }
    if (err.response?.status === 404) {
      return 'Không tìm thấy dữ liệu chiến dịch hoặc báo cáo tài chính.';
    }
  }
  return fallback;
}

/** Mảng 5 — Accountant Finance & Reports API (UC 2.17, 2.20) */
export const financeApi = {
  // UC 2.20: Tổng hợp dữ liệu thu, chi theo chiến dịch & khoảng thời gian
  aggregate: (params?: { campaignId?: string; fromDate?: string; toDate?: string }) => {
    const clean: Record<string, string> = {};
    if (params?.campaignId) clean.campaignId = params.campaignId;
    if (params?.fromDate) clean.fromDate = params.fromDate;
    if (params?.toDate) clean.toDate = params.toDate;
    return restHttpsClient.get<ApiEnvelope<IncomeExpenseAggregationDTO>>('/finance/aggregation', {
      params: Object.keys(clean).length > 0 ? clean : undefined,
    });
  },

  listExpenses: (params?: { campaignId?: string; fromDate?: string; toDate?: string }) =>
    restHttpsClient.get<ApiEnvelope<AggregatedExpenseItemDTO[]>>('/finance/aggregation/expenses', {
      params,
    }),

  recordExpense: (payload: RecordExpensePayload) =>
    restHttpsClient.post<ApiEnvelope<AggregatedExpenseItemDTO>>(
      '/finance/aggregation/expenses',
      payload
    ),

  // UC 2.17: Lập, xem lịch sử, xem chi tiết & xuất CSV báo cáo tài chính
  listReports: () => restHttpsClient.get<ApiEnvelope<FinancialReportSummaryDTO[]>>('/finance/reports'),

  getReportDetail: (reportId: string) =>
    restHttpsClient.get<ApiEnvelope<FinancialReportDetailDTO>>(`/finance/reports/${reportId}`),

  generateReport: (payload: GenerateReportPayload) =>
    restHttpsClient.post<ApiEnvelope<FinancialReportDetailDTO>>('/finance/reports', payload),

  exportReportCsvBlob: (reportId: string) =>
    restHttpsClient.get<Blob>(`/finance/reports/${reportId}/export`, {
      responseType: 'blob',
    }),

  exportCsvUrl: (reportId: string) => `/api/finance/reports/${reportId}/export`,
};
