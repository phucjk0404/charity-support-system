import { restHttpsClient } from './restHttpsClient';
import { SupportReceipt, SupportRequest } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 5 — Beneficiary Support API (UC 2.10, 2.11, 2.12, 2.14) */
export const supportApi = {
  submitRequest: (payload: {
    campaignId: string;
    circumstanceDetail: string;
    evidenceDocumentUrl?: string;
    requestedAmount: number;
  }) => restHttpsClient.post<ApiEnvelope<SupportRequest>>('/support/requests', payload),

  myRequests: () => restHttpsClient.get<ApiEnvelope<SupportRequest[]>>('/support/requests/my'),

  myHistory: () => restHttpsClient.get<ApiEnvelope<SupportReceipt[]>>('/support/history/my'),

  listPendingForAdmin: () =>
    restHttpsClient.get<ApiEnvelope<SupportRequest[]>>('/admin/support-requests/pending'),

  reviewRequest: (requestId: string, payload: { approve: boolean; rejectionReason?: string }) =>
    restHttpsClient.post<ApiEnvelope<SupportRequest>>(
      `/admin/support-requests/${requestId}/review`,
      payload
    ),
};
