import { restHttpsClient } from './restHttpsClient';
import { Donation, PaymentTransaction } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 3 — Donation & Payment QR API (UC 2.5, 2.6, 2.18) */
export const donationApi = {
  initiate: (
    payload: { campaignId: string; amount?: number; message?: string },
    idempotencyKey?: string
  ) =>
    restHttpsClient.postIdempotent<ApiEnvelope<{ donationId: string; transactionId: string; qrPayload: string }>>(
      '/donations',
      payload,
      idempotencyKey
    ),

  simulateWebhookCallback: (payload: {
    transactionId: string;
    amount: number;
    status: 'SUCCESS' | 'FAILED' | 'PENDING_RETRY';
    signature?: string;
  }) => restHttpsClient.post<ApiEnvelope<PaymentTransaction>>('/payments/webhook/callback', payload),

  myHistory: () => restHttpsClient.get<ApiEnvelope<Donation[]>>('/donations/my-history'),
};
