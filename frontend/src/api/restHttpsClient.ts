import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

export const SESSION_EXPIRED_EVENT = 'charity:session-expired';

export function generateIdempotencyKey(prefix = 'IDEM'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * RestHttpsClient — lớp tiện ích phía Client (Architecture Handbook Mục 2.3.3
 * & Describe Distribution Architecture Bảng 2).
 * - Đóng gói lời gọi REST/HTTPS (GET, POST, PUT), tuần tự hóa DTO sang JSON.
 * - Tự động gắn mã JWT Bearer Token vào header Authorization.
 * - Hỗ trợ khóa chống gửi trùng Idempotency-Key cho các yêu cầu nhạy cảm (VD: quyên góp).
 * - Đồng bộ trạng thái hết phiên khi máy chủ trả về HTTP 401 Unauthorized.
 */
class RestHttpsClient {
  private readonly client: AxiosInstance;

  constructor(baseURL = '/api') {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });

    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('charity_jwt_token');
      if (token && config.headers && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        const reqUrl = String(error.config?.url || '');
        const existingToken = localStorage.getItem('charity_jwt_token');
        if (error.response?.status === 401 && !reqUrl.includes('/auth/signin')) {
          localStorage.removeItem('charity_jwt_token');
          if (existingToken && !existingToken.startsWith('demo-jwt-') && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
          }
        }
        return Promise.reject(error);
      }
    );
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.get<T>(url, config);
    return res.data;
  }

  async post<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.post<T>(url, data, config);
    return res.data;
  }

  async postIdempotent<T, D = unknown>(
    url: string,
    data?: D,
    idempotencyKey?: string,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const key = idempotencyKey || generateIdempotencyKey();
    const mergedConfig: AxiosRequestConfig = {
      ...config,
      headers: {
        ...(config?.headers || {}),
        'Idempotency-Key': key,
      },
    };
    const res = await this.client.post<T>(url, data, mergedConfig);
    return res.data;
  }

  async put<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.put<T>(url, data, config);
    return res.data;
  }
}

export const restHttpsClient = new RestHttpsClient();
