import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

/**
 * RestHttpsClient — lớp tiện ích phía Client (tương ứng Architecture Handbook Mục 2.3.3).
 * Đóng gói lời gọi REST/HTTPS (GET, POST, PUT), tự động gắn mã JWT vào header Authorization
 * và xử lý lỗi 401/403 tập trung.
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
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('charity_jwt_token');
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

  async put<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.put<T>(url, data, config);
    return res.data;
  }
}

export const restHttpsClient = new RestHttpsClient();
