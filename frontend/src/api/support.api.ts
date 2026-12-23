import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { Campaign, ReviewStatus, SupportReceipt, SupportRequest } from '../types/domain';
import { ApiEnvelope } from './auth.api';

export interface SupportRequestDTO extends SupportRequest {
  campaignName?: string;
  campaignStatus?: string | null;
  campaignCollectedAmount?: number | null;
  beneficiaryEmail?: string | null;
  beneficiaryPhone?: string | null;
  circumstanceSummary?: string | null;
}

export interface SupportReceiptDTO extends SupportReceipt {
  campaignName?: string;
  beneficiaryName?: string;
  circumstanceDetail?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

export function hasRealSupportJwt(): boolean {
  const token = localStorage.getItem('charity_jwt_token');
  return Boolean(token && token.split('.').length === 3 && !token.startsWith('demo-jwt-'));
}

export function isSupportBackendUnreachable(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  return !err.response || err.response.status === 502 || err.response.status === 503 || err.response.status === 504;
}

export function extractSupportApiError(err: unknown, fallback = 'Không thể kết nối máy chủ hỗ trợ.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 409) {
      return 'Xung đột dữ liệu: hồ sơ đã tồn tại hoặc vừa được thẩm định bởi phiên khác.';
    }
    if (err.response?.status === 403) {
      return 'Bạn không có quyền truy cập hồ sơ hỗ trợ này (403 Forbidden).';
    }
  }
  return fallback;
}

/** Mảng 5 — Beneficiary Support API (UC 2.10, 2.11, 2.12, 2.14) */
export const supportApi = {
  listOpenCampaigns: () =>
    restHttpsClient.get<ApiEnvelope<Campaign[]>>('/support/campaigns/open'),

  uploadEvidence: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return restHttpsClient.post<
      ApiEnvelope<{ fileName: string; evidenceDocumentUrl: string; sizeBytes: number }>
    >('/support/evidence/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  submitRequest: (payload: {
    campaignId: string;
    circumstanceDetail: string;
    evidenceDocumentUrl?: string;
    requestedAmount: number;
    address?: string;
  }) => restHttpsClient.post<ApiEnvelope<SupportRequestDTO>>('/support/requests', payload),

  myRequests: () => restHttpsClient.get<ApiEnvelope<SupportRequestDTO[]>>('/support/requests/my'),

  getRequestDetail: (requestId: string) =>
    restHttpsClient.get<ApiEnvelope<SupportRequestDTO>>(`/support/requests/${requestId}`),

  myHistory: () => restHttpsClient.get<ApiEnvelope<SupportReceiptDTO[]>>('/support/history/my'),

  getReceiptDetail: (receiptId: string) =>
    restHttpsClient.get<ApiEnvelope<SupportReceiptDTO>>(`/support/history/${receiptId}`),

  listForAdmin: (status: ReviewStatus | 'ALL' = 'ALL') =>
    restHttpsClient.get<ApiEnvelope<SupportRequestDTO[]>>('/admin/support-requests', {
      params: { status },
    }),

  listPendingForAdmin: () =>
    restHttpsClient.get<ApiEnvelope<SupportRequestDTO[]>>('/admin/support-requests/pending'),

  getAdminDetail: (requestId: string) =>
    restHttpsClient.get<ApiEnvelope<SupportRequestDTO>>(`/admin/support-requests/${requestId}`),

  reviewRequest: (
    requestId: string,
    payload: { approve: boolean; rejectionReason?: string; supportNote?: string; version?: number }
  ) =>
    restHttpsClient.post<ApiEnvelope<SupportRequestDTO>>(
      `/admin/support-requests/${requestId}/review`,
      payload
    ),
};
