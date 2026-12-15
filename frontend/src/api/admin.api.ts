import { restHttpsClient } from './restHttpsClient';
import { Account, Campaign } from '../types/domain';
import { ApiEnvelope } from './auth.api';
import { CampaignDetailDTO, CampaignSummaryDTO } from './campaign.api';

export interface CreateCampaignPayload {
  campaignId?: string;
  campaignName: string;
  category: string;
  description: string;
  location: string;
  targetBeneficiaryGroup: string;
  targetAmount: number;
  maxVolunteers: number;
  startDate: string;
  endDate: string;
  acceptingDonations: boolean;
  acceptingVolunteers: boolean;
  acceptingSupportRequests: boolean;
}

export interface UpdateCampaignPayload {
  campaignName?: string;
  category?: string;
  description?: string;
  location?: string;
  targetBeneficiaryGroup?: string;
  targetAmount?: number;
  maxVolunteers?: number;
  startDate?: string;
  endDate?: string;
  acceptingDonations?: boolean;
  acceptingVolunteers?: boolean;
  acceptingSupportRequests?: boolean;
  version?: number;
}

export interface CloseCampaignPayload {
  status?: 'CLOSED' | 'COMPLETED';
}

/** Chuyển chuỗi ngày/giờ ISO từ Backend (YYYY-MM-DDTHH:mm:ss) về YYYY-MM-DD cho input[type="date"]. */
export function toDateInputValue(iso?: string | null, fallback = ''): string {
  if (!iso) return fallback;
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

/** Chuẩn hóa YYYY-MM-DD sang ISO LocalDateTime đầu ngày cho Backend Spring Boot. */
export function toStartOfDayIso(dateStr: string): string {
  if (!dateStr) return dateStr;
  return dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`;
}

/** Chuẩn hóa YYYY-MM-DD sang ISO LocalDateTime cuối ngày cho Backend Spring Boot. */
export function toEndOfDayIso(dateStr: string): string {
  if (!dateStr) return dateStr;
  return dateStr.includes('T') ? dateStr : `${dateStr}T23:59:59`;
}

/** Mảng 2 — Admin Users & Campaigns API (UC 2.13, 2.16) */
export const adminApi = {
  // UC 2.13: Quản lý người dùng
  listUsers: () => restHttpsClient.get<ApiEnvelope<Account[]>>('/admin/users'),

  updateUser: (accountId: string, payload: Partial<Account>) =>
    restHttpsClient.put<ApiEnvelope<Account>>(`/admin/users/${accountId}`, payload),

  toggleUserLock: (accountId: string, reason?: string) =>
    restHttpsClient.post<ApiEnvelope<Account>>(`/admin/users/${accountId}/toggle-lock`, { reason }),

  // UC 2.16: Quản lý chiến dịch
  listCampaigns: (params?: { keyword?: string; category?: string; status?: string }) => {
    const cleanParams: Record<string, string> = {};
    if (params?.keyword && params.keyword.trim()) cleanParams.keyword = params.keyword.trim();
    if (params?.category && params.category !== 'ALL') cleanParams.category = params.category;
    if (params?.status && params.status !== 'ALL') cleanParams.status = params.status;
    return restHttpsClient.get<ApiEnvelope<CampaignSummaryDTO[]>>('/admin/campaigns', {
      params: Object.keys(cleanParams).length > 0 ? cleanParams : undefined,
    });
  },

  getCampaignDetail: (campaignId: string) =>
    restHttpsClient.get<ApiEnvelope<CampaignDetailDTO>>(`/admin/campaigns/${campaignId}`),

  createCampaign: (payload: CreateCampaignPayload) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>('/admin/campaigns', payload),

  updateCampaign: (campaignId: string, payload: UpdateCampaignPayload) =>
    restHttpsClient.put<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}`, payload),

  closeCampaign: (campaignId: string, payload?: CloseCampaignPayload) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}/close`, payload),
};
