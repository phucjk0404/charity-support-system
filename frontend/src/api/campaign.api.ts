import { restHttpsClient } from './restHttpsClient';
import { Campaign } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 2 — Campaign Lookup API (UC 2.4) */
export const campaignApi = {
  search: (params?: { keyword?: string; category?: string; status?: string }) =>
    restHttpsClient.get<ApiEnvelope<Campaign[]>>('/campaigns', { params }),

  getDetail: (campaignId: string) =>
    restHttpsClient.get<ApiEnvelope<Campaign>>(`/campaigns/${campaignId}`),
};
