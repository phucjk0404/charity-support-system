import axios from 'axios';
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

export interface ListUsersParams {
  keyword?: string;
  role?: string;
  status?: string;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
  version?: number;
  skills?: string;
  availability?: string;
  address?: string;
  circumstanceSummary?: string;
}

export function hasRealAdminJwt(): boolean {
  const token = localStorage.getItem('charity_jwt_token');
  return Boolean(token && token.split('.').length === 3 && !token.startsWith('demo-jwt-'));
}

export function isAdminBackendUnreachable(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  return !err.response || err.response.status === 502 || err.response.status === 503 || err.response.status === 504;
}

export function extractAdminApiError(err: unknown, fallback = 'Đã xảy ra lỗi khi kết nối máy chủ.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 409) {
      return 'Xung đột dữ liệu: tài khoản vừa được cập nhật bởi phiên khác hoặc email đã tồn tại.';
    }
    if (err.response?.status === 403) {
      return 'Bạn không có quyền quản trị để thực hiện thao tác này (403 Forbidden).';
    }
  }
  return fallback;
}

/** Mảng 2 — Admin Users & Campaigns API (UC 2.13, 2.16) */
export const adminApi = {
  // UC 2.13: Quản lý người dùng
  listUsers: (params?: ListUsersParams) =>
    restHttpsClient.get<ApiEnvelope<Account[]>>('/admin/users', {
      params: {
        ...(params?.keyword ? { keyword: params.keyword } : {}),
        ...(params?.role && params.role !== 'ALL' ? { role: params.role } : {}),
        ...(params?.status && params.status !== 'ALL' ? { status: params.status } : {}),
      },
    }),

  getUserDetail: (accountId: string) =>
    restHttpsClient.get<ApiEnvelope<Account>>(`/admin/users/${accountId}`),

  updateUser: (accountId: string, payload: UpdateUserPayload) =>
    restHttpsClient.put<ApiEnvelope<Account>>(`/admin/users/${accountId}`, payload),

  toggleUserLock: (accountId: string, reason?: string, version?: number) =>
    restHttpsClient.post<ApiEnvelope<Account>>(`/admin/users/${accountId}/toggle-lock`, {
      reason,
      version,
    }),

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
