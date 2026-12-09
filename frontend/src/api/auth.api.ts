import { restHttpsClient } from './restHttpsClient';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface SignInResponse {
  accessToken?: string;
  requireOtp?: boolean;
  accountId?: string;
  username?: string;
  fullName?: string;
  role?: string;
}

/** Mảng 1 — Auth API (UC 2.1, 2.2, 2.3) */
export const authApi = {
  signIn: (payload: { username: string; password: string; otp?: string }) =>
    restHttpsClient.post<ApiEnvelope<SignInResponse>>('/auth/signin', payload),

  signUp: (payload: {
    username: string;
    password: string;
    fullName: string;
    email: string;
    phoneNumber?: string;
    role: 'DONOR' | 'VOLUNTEER' | 'BENEFICIARY';
    skills?: string;
    availability?: string;
    address?: string;
    circumstanceSummary?: string;
  }) => restHttpsClient.post<ApiEnvelope<Record<string, unknown>>>('/auth/signup', payload),
};
