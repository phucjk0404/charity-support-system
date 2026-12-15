import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { CampaignStatus } from '../types/domain';
import { ApiEnvelope } from './auth.api';

// ==================== DTOs khớp 1-1 với Backend Mảng 2 (UC 2.4 & UC 2.16) ====================

export interface CampaignSummaryDTO {
  campaignId: string;
  campaignName: string;
  category: string;
  description: string;
  location: string;
  targetBeneficiaryGroup: string;
  targetAmount: number;
  collectedAmount: number;
  startDate: string;
  endDate: string;
  status: CampaignStatus;
  acceptingDonations: boolean;
  maxVolunteers: number;
  approvedVolunteers: number;
  acceptingVolunteers: boolean;
  acceptingSupportRequests: boolean;
  version: number;
  progressPercent?: number;
  remainingVolunteerSlots?: number;
  totalSpent?: number;
  confirmedDonationCount?: number;
  coverGradient?: string;
}

export interface PublicDonationItemDTO {
  donationId: string;
  donorName: string;
  amount: number;
  message: string | null;
  donatedAt: string;
}

export interface PublicExpenseItemDTO {
  expenseId: string;
  amount: number;
  purpose: string;
  recordedAt: string;
  recordedBy: string;
}

export interface CampaignDetailDTO extends CampaignSummaryDTO {
  donations: PublicDonationItemDTO[];
  expenses: PublicExpenseItemDTO[];
}

export interface CampaignOverviewStatsDTO {
  totalCollected: number;
  totalDisbursed: number;
  totalConfirmedDonations: number;
  totalApprovedVolunteers: number;
  totalCampaigns: number;
  openCampaigns: number;
  completedCampaigns: number;
  closedCampaigns: number;
  categories: string[];
}

// ==================== Helpers ====================

const CATEGORY_GRADIENTS: Record<string, string> = {
  'Giáo dục & Trẻ em': 'from-cyan-700 via-cyan-600 to-teal-500',
  'Cứu trợ thiên tai': 'from-sky-800 via-cyan-700 to-sky-500',
  'Y tế & Sức khỏe': 'from-teal-700 via-emerald-600 to-cyan-600',
  'Cơ sở hạ tầng': 'from-slate-700 via-cyan-800 to-teal-700',
  'An sinh cộng đồng': 'from-cyan-800 via-teal-700 to-emerald-600',
};

export function getCampaignGradient(category?: string, existing?: string): string {
  if (existing && existing.trim()) return existing;
  if (category && CATEGORY_GRADIENTS[category]) return CATEGORY_GRADIENTS[category];
  return 'from-cyan-700 via-teal-600 to-sky-600';
}

/** Trả về true nếu Backend chưa khởi chạy hoặc không thể kết nối mạng (dùng để fallback sang Demo UI cho trang công khai). */
export function isBackendUnreachableError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  if (!err.response) return true;
  return err.response.status === 502 || err.response.status === 503 || err.response.status === 504;
}

/** Trích xuất thông báo lỗi tiếng Việt từ GlobalExceptionHandler của Backend. */
export function extractCampaignApiError(
  err: unknown,
  fallback = 'Đã xảy ra lỗi khi kết nối máy chủ.'
): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 404) return 'Không tìm thấy chiến dịch yêu cầu.';
    if (err.response?.status === 409) {
      return 'Xung đột dữ liệu: chiến dịch vừa được cập nhật hoặc đã kết thúc. Vui lòng tải lại.';
    }
    if (err.response?.status === 403) {
      return 'Bạn không có quyền thực hiện thao tác này (403 Forbidden).';
    }
  }
  return fallback;
}

// ==================== Mảng 2 — Campaign Lookup API (UC 2.4 — Public) ====================

export const campaignApi = {
  search: (params?: { keyword?: string; category?: string; status?: string }) => {
    const cleanParams: Record<string, string> = {};
    if (params?.keyword && params.keyword.trim()) cleanParams.keyword = params.keyword.trim();
    if (params?.category && params.category !== 'ALL') cleanParams.category = params.category;
    if (params?.status && params.status !== 'ALL') cleanParams.status = params.status;
    return restHttpsClient.get<ApiEnvelope<CampaignSummaryDTO[]>>('/campaigns', {
      params: Object.keys(cleanParams).length > 0 ? cleanParams : undefined,
    });
  },

  getOverview: () => restHttpsClient.get<ApiEnvelope<CampaignOverviewStatsDTO>>('/campaigns/overview'),

  getCategories: () => restHttpsClient.get<ApiEnvelope<string[]>>('/campaigns/categories'),

  getDetail: (campaignId: string) =>
    restHttpsClient.get<ApiEnvelope<CampaignDetailDTO>>(`/campaigns/${campaignId}`),
};
