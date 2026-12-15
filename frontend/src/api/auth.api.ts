import axios from 'axios';
import { restHttpsClient } from './restHttpsClient';
import { Role } from '../types/domain';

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
  email?: string;
  phoneNumber?: string;
  role?: Role;
}

export function isAuthBackendUnreachable(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  if (!err.response) return true;
  return err.response.status === 502 || err.response.status === 503 || err.response.status === 504;
}

export function extractAuthApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  return fallback;
}

/** Mảng 1 — Auth API (UC 2.1, 2.2, 2.3) */
export const authApi = {
  signIn: (payload: { username: string; password: string; otp?: string }) =>
    restHttpsClient.post<ApiEnvelope<SignInResponse>>('/auth/signin', payload),

  signOut: (token?: string) =>
    restHttpsClient.post<ApiEnvelope<void>>(
      '/auth/signout',
      undefined,
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
    ),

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
