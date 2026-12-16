import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { Campaign, Donation, PaymentStatus, PaymentTransaction } from '../types/domain';
import { ApiEnvelope } from './auth.api';

export interface InitiateDonationResponse {
  donationId: string;
  transactionId: string;
  campaignId: string;
  campaignName: string;
  amount: number;
  paymentStatus: PaymentStatus;
  donatedAt: string;
  qrPayload: string;
}

export interface DonationDetailDTO extends Donation {
  campaignName?: string;
  signature?: string | null;
  qrPayload?: string | null;
}

export function hasRealDonationJwt(): boolean {
  const token = localStorage.getItem('charity_jwt_token');
  return Boolean(token && token.split('.').length === 3 && !token.startsWith('demo-jwt-'));
}

export function isDonationBackendUnreachable(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  return !err.response || err.response.status === 502 || err.response.status === 503 || err.response.status === 504;
}

export function extractDonationApiError(err: unknown, fallback = 'Không thể kết nối máy chủ thanh toán.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 403) {
      return 'Bạn không có quyền thực hiện thao tác này (403 Forbidden).';
    }
    if (err.response?.status === 409) {
      return 'Xung đột cập nhật đồng thời. Vui lòng thử lại.';
    }
  }
  return fallback;
}

/** Mảng 3 — Donation & Payment QR API (UC 2.5, 2.6, 2.18) */
export const donationApi = {
  listOpenCampaigns: () =>
    restHttpsClient.get<ApiEnvelope<Campaign[]>>('/donations/campaigns/open'),

  initiate: (
    payload: { campaignId: string; amount?: number; message?: string },
    idempotencyKey?: string
  ) =>
    restHttpsClient.postIdempotent<ApiEnvelope<InitiateDonationResponse>>(
      '/donations',
      payload,
      idempotencyKey
    ),

  getByTransaction: (transactionId: string) =>
    restHttpsClient.get<ApiEnvelope<DonationDetailDTO>>(`/donations/by-transaction/${transactionId}`),

  getDetail: (donationId: string) =>
    restHttpsClient.get<ApiEnvelope<DonationDetailDTO>>(`/donations/${donationId}`),

  simulateGatewayCallback: (payload: {
    transactionId: string;
    amount: number;
    status: 'SUCCESS' | 'FAILED' | 'PENDING_RETRY';
  }) => restHttpsClient.post<ApiEnvelope<PaymentTransaction>>('/payments/demo-gateway/simulate', payload),

  simulateWebhookCallback: (payload: {
    transactionId: string;
    amount: number;
    status: 'SUCCESS' | 'FAILED' | 'PENDING_RETRY';
    signature?: string;
  }) => restHttpsClient.post<ApiEnvelope<PaymentTransaction>>('/payments/webhook/callback', payload),

  myHistory: (includeUnconfirmed = false) =>
    restHttpsClient.get<ApiEnvelope<DonationDetailDTO[]>>('/donations/my-history', {
      params: { includeUnconfirmed },
    }),
};
