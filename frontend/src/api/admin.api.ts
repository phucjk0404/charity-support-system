import { restHttpsClient } from './restHttpsClient';
import { Account, Campaign } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 2 — Admin Users & Campaigns API (UC 2.13, 2.16) */
export const adminApi = {
  listUsers: () => restHttpsClient.get<ApiEnvelope<Account[]>>('/admin/users'),

  updateUser: (accountId: string, payload: Partial<Account>) =>
    restHttpsClient.put<ApiEnvelope<Account>>(`/admin/users/${accountId}`, payload),

  toggleUserLock: (accountId: string, reason?: string) =>
    restHttpsClient.post<ApiEnvelope<Account>>(`/admin/users/${accountId}/toggle-lock`, { reason }),

  createCampaign: (payload: Partial<Campaign>) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>('/admin/campaigns', payload),

  updateCampaign: (campaignId: string, payload: Partial<Campaign>) =>
    restHttpsClient.put<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}`, payload),

  closeCampaign: (campaignId: string) =>
    restHttpsClient.post<ApiEnvelope<Campaign>>(`/admin/campaigns/${campaignId}/close`),
};
