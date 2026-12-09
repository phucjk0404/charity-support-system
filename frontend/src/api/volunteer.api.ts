import { restHttpsClient } from './restHttpsClient';
import { NotificationItem, VolunteerParticipation, VolunteerRegistration } from '../types/domain';
import { ApiEnvelope } from './auth.api';

/** Mảng 4 — Volunteer & Notification API (UC 2.7, 2.8, 2.9, 2.15, 2.19) */
export const volunteerApi = {
  register: (payload: { campaignId: string; note?: string }) =>
    restHttpsClient.post<ApiEnvelope<VolunteerRegistration>>('/volunteers/registrations', payload),

  myRegistrations: () =>
    restHttpsClient.get<ApiEnvelope<VolunteerRegistration[]>>('/volunteers/registrations/my'),

  myParticipations: () =>
    restHttpsClient.get<ApiEnvelope<VolunteerParticipation[]>>('/volunteers/participations/my'),

  listPendingForAdmin: () =>
    restHttpsClient.get<ApiEnvelope<VolunteerRegistration[]>>('/volunteers/registrations/pending'),

  reviewRegistration: (registrationId: string, payload: { approve: boolean; rejectionReason?: string }) =>
    restHttpsClient.post<ApiEnvelope<VolunteerRegistration>>(
      `/volunteers/registrations/${registrationId}/review`,
      payload
    ),

  myNotifications: () => restHttpsClient.get<ApiEnvelope<NotificationItem[]>>('/notifications/my'),
};
