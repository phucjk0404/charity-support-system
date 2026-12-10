import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { NotificationItem, ReviewStatus } from '../types/domain';
import { ApiEnvelope } from './auth.api';

// ==================== DTOs khớp 1-1 với Backend Mảng 4 ====================

export interface OpenVolunteerCampaignDTO {
  campaignId: string;
  campaignName: string;
  category: string;
  location: string;
  startDate: string;
  endDate: string;
  maxVolunteers: number;
  approvedVolunteers: number;
  remainingSlots: number;
  alreadyRegistered: boolean;
}

export interface PrepareRegistrationDTO {
  campaignId: string;
  campaignName: string;
  location: string;
  maxVolunteers: number;
  approvedVolunteers: number;
  remainingSlots: number;
  volunteerId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  skills: string;
  availability: string;
  alreadyRegistered: boolean;
}

export interface SubmitRegistrationPayload {
  campaignId: string;
  skills: string;
  availability: string;
  note?: string;
}

export interface VolunteerRegistrationDetailDTO {
  registrationId: string;
  campaignId: string;
  campaignName: string;
  campaignLocation: string;
  campaignStartDate: string | null;
  campaignEndDate: string | null;
  volunteerId: string;
  volunteerName: string;
  volunteerEmail: string;
  volunteerPhone: string;
  skills: string;
  availability: string;
  note: string | null;
  registeredAt: string;
  reviewStatus: ReviewStatus;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  version: number;
}

export interface VolunteerParticipationDetailDTO {
  participationId: string;
  registrationId: string;
  campaignId: string;
  campaignName: string;
  campaignLocation: string;
  campaignStartDate: string | null;
  campaignEndDate: string | null;
  approvedAt: string;
  participationStatus: 'ASSIGNED' | 'COMPLETED';
  note: string | null;
}

// ==================== Helpers (Dual-mode API thật / Demo) ====================

/** Trả về true nếu người dùng đang đăng nhập bằng JWT thật từ Spring Boot (không phải token demo). */
export function hasRealBackendJwt(): boolean {
  const token = localStorage.getItem('charity_jwt_token');
  return Boolean(token && token.split('.').length === 3 && !token.startsWith('demo-jwt-'));
}

/** Trích xuất thông báo lỗi tiếng Việt từ GlobalExceptionHandler của Backend. */
export function extractApiErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi khi kết nối máy chủ.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.response?.status === 409) {
      return 'Xung đột dữ liệu: bản ghi vừa được xử lý bởi phiên khác. Vui lòng tải lại.';
    }
    if (err.response?.status === 403) {
      return 'Bạn không có quyền thực hiện thao tác này (403 Forbidden).';
    }
  }
  return fallback;
}

// ==================== Mảng 4 REST API Client (UC 2.7, 2.8, 2.9, 2.15, 2.19) ====================

export const volunteerApi = {
  // UC 2.7: Đăng ký tham gia chiến dịch
  loadOpenCampaigns: () =>
    restHttpsClient.get<ApiEnvelope<OpenVolunteerCampaignDTO[]>>('/volunteers/campaigns/open'),

  prepareRegistration: (campaignId: string) =>
    restHttpsClient.get<ApiEnvelope<PrepareRegistrationDTO>>('/volunteers/registrations/prepare', {
      params: { campaignId },
    }),

  submitRegistration: (payload: SubmitRegistrationPayload) =>
    restHttpsClient.post<ApiEnvelope<VolunteerRegistrationDetailDTO>>('/volunteers/registrations', payload),

  // UC 2.8: Xem danh sách chiến dịch đã đăng ký & chi tiết
  myRegistrations: () =>
    restHttpsClient.get<ApiEnvelope<VolunteerRegistrationDetailDTO[]>>('/volunteers/registrations/my'),

  getRegistrationDetail: (registrationId: string) =>
    restHttpsClient.get<ApiEnvelope<VolunteerRegistrationDetailDTO>>(
      `/volunteers/registrations/${registrationId}`
    ),

  // UC 2.9: Xem lịch sử tham gia & chi tiết
  myParticipations: () =>
    restHttpsClient.get<ApiEnvelope<VolunteerParticipationDetailDTO[]>>('/volunteers/participations/my'),

  getParticipationDetail: (participationId: string) =>
    restHttpsClient.get<ApiEnvelope<VolunteerParticipationDetailDTO>>(
      `/volunteers/participations/${participationId}`
    ),

  markParticipationCompleted: (participationId: string) =>
    restHttpsClient.post<ApiEnvelope<VolunteerParticipationDetailDTO>>(
      `/volunteers/participations/${participationId}/complete`
    ),

  // UC 2.15: Quản trị viên xét duyệt đăng ký tình nguyện viên
  listRegistrationsForAdmin: (status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL') =>
    restHttpsClient.get<ApiEnvelope<VolunteerRegistrationDetailDTO[]>>('/volunteers/registrations/pending', {
      params: status ? { status } : undefined,
    }),

  approveRegistration: (registrationId: string) =>
    restHttpsClient.post<ApiEnvelope<VolunteerRegistrationDetailDTO>>(
      `/volunteers/registrations/${registrationId}/approve`
    ),

  rejectRegistration: (registrationId: string, rejectionReason: string) =>
    restHttpsClient.post<ApiEnvelope<VolunteerRegistrationDetailDTO>>(
      `/volunteers/registrations/${registrationId}/reject`,
      { rejectionReason }
    ),

  // UC 2.19: Thông báo kết quả xét duyệt & gửi lại khi PENDING_RETRY
  myNotifications: () => restHttpsClient.get<ApiEnvelope<NotificationItem[]>>('/notifications/my'),

  allNotificationsForAdmin: () => restHttpsClient.get<ApiEnvelope<NotificationItem[]>>('/notifications/all'),

  pendingRetryNotifications: () =>
    restHttpsClient.get<ApiEnvelope<NotificationItem[]>>('/notifications/pending-retry'),

  retryNotification: (notificationId: string) =>
    restHttpsClient.post<ApiEnvelope<NotificationItem>>(`/notifications/${notificationId}/retry`),
};
