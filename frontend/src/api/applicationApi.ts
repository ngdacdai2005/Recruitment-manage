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
  source?: string;
  saveAsDefault?: boolean;
}

export interface ManualApplicationRequest {
  fullName: string;
  email: string;
  phone?: string;
  jobId: number;
  source?: string;
  experienceYears?: string;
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
  roleName?: string;
  departmentName?: string;
  positionName?: string;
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
    source?: string;
    keyword?: string; 
    sortDir?: 'asc' | 'desc';
    page?: number; 
    size?: number 
  }): Promise<PageResult<Application>> => {
    return request<PageResult<Application>>('/admin/applications', {
      method: 'GET',
      params: params as Record<string, any>,
    });
  },

  getAdminApplicationById: async (id: number): Promise<Application> => {
    return request<Application>(`/admin/applications/${id}`);
  },

  createManualApplication: async (data: ManualApplicationRequest): Promise<Application> => {
    return request<Application>('/admin/applications/manual', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteApplication: async (id: number): Promise<void> => {
    return request<void>(`/admin/applications/${id}`, {
      method: 'DELETE',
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

  withdrawApplication: async (applicationId: number, reason?: string): Promise<Application> => {
    return request<Application>(`/candidate/applications/${applicationId}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  respondOffer: async (applicationId: number, accept: boolean, note?: string): Promise<Application> => {
    return request<Application>(`/candidate/applications/${applicationId}/offer-response`, {
      method: 'POST',
      body: JSON.stringify({ accept, note }),
    });
  },
};
