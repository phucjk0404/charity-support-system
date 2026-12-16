import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { Account, Campaign } from '../types/domain';
import { ApiEnvelope } from './auth.api';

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

  createCampaign: (payload: Partial<Campaign>) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>('/admin/campaigns', payload),

  updateCampaign: (campaignId: string, payload: Partial<Campaign>) =>
    restHttpsClient.put<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}`, payload),

  closeCampaign: (campaignId: string) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}/close`),
};
