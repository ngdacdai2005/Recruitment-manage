import { request, API_BASE_URL } from './client';
import { DashboardStats, RecruitmentReport } from '../types';

export interface ReportFilterParams {
  fromDate?: string;
  toDate?: string;
  jobId?: number;
}

export const reportApi = {
  getDashboardOverview: async (): Promise<DashboardStats> => {
    return request<DashboardStats>('/admin/reports/dashboard');
  },

  getRecruitmentReport: async (params?: ReportFilterParams): Promise<RecruitmentReport> => {
    return request<RecruitmentReport>('/admin/reports/recruitment', {
      method: 'GET',
      params: params as Record<string, any>,
    });
  },

  getExportUrl: (params?: ReportFilterParams): string => {
    const search = new URLSearchParams();
    if (params?.fromDate) search.set('fromDate', params.fromDate);
    if (params?.toDate) search.set('toDate', params.toDate);
    if (params?.jobId) search.set('jobId', String(params.jobId));
    const qs = search.toString();
    return `${API_BASE_URL}/admin/reports/recruitment/export${qs ? `?${qs}` : ''}`;
  },
};
