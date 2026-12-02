import { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { parseApiError } from './apiError';
import { getToken, removeToken, setToken } from './client';

export function setupInterceptors(axiosInstance: AxiosInstance): void {
  // Request Interceptor: đính kèm Bearer token từ sessionStorage
  axiosInstance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = getToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(parseApiError(error))
  );

  // Response Interceptor: unwrap data & chỉ Refresh Token khi phiên hiện tại đang có token
  axiosInstance.interceptors.response.use(
    (response: AxiosResponse) => {
      return response.data;
    },
    async (error) => {
      const originalRequest = error.config;
      const hasCurrentToken = Boolean(getToken());

      if (
        error.response?.status === 401 &&
        hasCurrentToken &&
        !originalRequest._retry &&
        !originalRequest.url?.includes('/auth/login') &&
        !originalRequest.url?.includes('/auth/refresh')
      ) {
        originalRequest._retry = true;
        try {
          const refreshResponse = await axiosInstance.post('/auth/refresh', {});
          const newAccessToken =
            (refreshResponse as any)?.accessToken ||
            (refreshResponse as any)?.data?.accessToken;

          if (newAccessToken) {
            setToken(newAccessToken);
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            }
            return axiosInstance(originalRequest);
          }
        } catch {
          removeToken();
        }
      }

      return Promise.reject(parseApiError(error));
    }
  );
}
