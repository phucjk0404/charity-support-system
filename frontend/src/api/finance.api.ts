import { restHttpsClient } from './restHttpsClient';
import { Expense, FinancialReport } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 5 — Accountant Finance & Reports API (UC 2.17, 2.20) */
export const financeApi = {
  aggregate: (campaignId?: string) =>
    restHttpsClient.get<ApiEnvelope<Record<string, unknown>>>('/finance/aggregation', {
      params: campaignId ? { campaignId } : undefined,
    }),

  recordExpense: (payload: { campaignId: string; amount: number; purpose: string }) =>
    restHttpsClient.post<ApiEnvelope<Expense>>('/finance/aggregation/expenses', payload),

  listReports: () => restHttpsClient.get<ApiEnvelope<FinancialReport[]>>('/finance/reports'),

  generateReport: (payload: {
    campaignId?: string;
    campaignScope?: string;
    fromDate?: string;
    toDate?: string;
  }) => restHttpsClient.post<ApiEnvelope<FinancialReport>>('/finance/reports', payload),

  exportCsvUrl: (reportId: string) => `/api/finance/reports/${reportId}/export`,
};
