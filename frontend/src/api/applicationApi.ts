import { request } from './client';
import { Application, ApplicationHistory, ApplicationStatus } from '../types';
import { PageResult } from './jobApi';

export interface ApplyJobRequest {
  jobId: number;
  fullName: string;
  email: string;
  phone: string;
  expectedSalary?: number;
  availableDate?: string;
  resumeUrl: string;
  resumeFilename?: string;
  coverLetter?: string;
}

export interface ChangeStatusRequest {
  toStatus: ApplicationStatus;
  note?: string;
  rejectionReason?: string;
  assignedLeaderId?: number;
  leaderReviewNote?: string;
}

export interface Reviewer {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
}

export const applicationApi = {
  applyJob: async (data: ApplyJobRequest): Promise<Application> => {
    return request<Application>('/candidate/applications/apply', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMyApplications: async (): Promise<Application[]> => {
    return request<Application[]>('/candidate/applications/my-applications');
  },

  getApplicationTracking: async (applicationId: number): Promise<ApplicationHistory[]> => {
    return request<ApplicationHistory[]>(`/candidate/applications/${applicationId}/tracking`);
  },

  getAdminApplications: async (params?: { 
    jobId?: number; 
    status?: ApplicationStatus; 
    leaderId?: number;
    keyword?: string; 
    page?: number; 
    size?: number 
  }): Promise<PageResult<Application>> => {
    return request<PageResult<Application>>('/admin/applications', {
      method: 'GET',
      params: params as Record<string, any>,
    });
  },

  getReviewers: async (): Promise<Reviewer[]> => {
    return request<Reviewer[]>('/admin/applications/reviewers');
  },

  assignLeader: async (applicationId: number, leaderId: number, note?: string): Promise<Application> => {
    return request<Application>(`/admin/applications/${applicationId}/assign-leader`, {
      method: 'PATCH',
      body: JSON.stringify({ leaderId, note }),
    });
  },

  leaderReview: async (applicationId: number, approved: boolean, note?: string): Promise<Application> => {
    return request<Application>(`/admin/applications/${applicationId}/leader-review`, {
      method: 'PATCH',
      body: JSON.stringify({ approved, note }),
    });
  },

  updateStatus: async (applicationId: number, data: ChangeStatusRequest): Promise<Application> => {
    return request<Application>(`/admin/applications/${applicationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
