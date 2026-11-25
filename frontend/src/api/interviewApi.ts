import { request } from './client';
import { Interview, InterviewEvaluation } from '../types';

export interface ScheduleInterviewRequest {
  applicationId: number;
  interviewerId: number;
  scheduledAt: string; // ISO datetime
  durationMinutes: number;
  interviewType: 'ONLINE' | 'OFFLINE';
  locationOrLink: string;
  notes?: string;
  slotId?: number;
}

export interface EvaluationRequest {
  technicalScore: number;
  communicationScore: number;
  problemSolvingScore: number;
  teamworkScore: number;
  generalNotes?: string;
  result: 'PASS' | 'FAIL' | 'PENDING';
}

export const interviewApi = {
  scheduleInterview: async (data: ScheduleInterviewRequest): Promise<Interview> => {
    return request<Interview>('/admin/interviews', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAdminInterviews: async (params?: { interviewerId?: number; search?: string } | number): Promise<Interview[]> => {
    const query = typeof params === 'number' ? { interviewerId: params } : params;
    return request<Interview[]>('/admin/interviews', {
      method: 'GET',
      params: query as Record<string, any>,
    });
  },

  getInterviewsByApplication: async (applicationId: number): Promise<Interview[]> => {
    return request<Interview[]>(`/admin/interviews/application/${applicationId}`);
  },

  getInterviewById: async (id: number): Promise<Interview> => {
    return request<Interview>(`/admin/interviews/${id}`);
  },

  getCandidateInterviews: async (): Promise<Interview[]> => {
    return request<Interview[]>('/candidate/interviews');
  },

  evaluateInterview: async (interviewId: number, data: EvaluationRequest): Promise<InterviewEvaluation> => {
    return request<InterviewEvaluation>(`/admin/interviews/${interviewId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  cancelInterview: async (interviewId: number, reason?: string): Promise<Interview> => {
    return request<Interview>(`/admin/interviews/${interviewId}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },

  rescheduleInterview: async (interviewId: number, data: ScheduleInterviewRequest): Promise<Interview> => {
    return request<Interview>(`/admin/interviews/${interviewId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  confirmCandidateInterview: async (interviewId: number): Promise<Interview> => {
    return request<Interview>(`/candidate/interviews/${interviewId}/confirm`, {
      method: 'POST',
    });
  },

  requestCandidateReschedule: async (interviewId: number, reason: string): Promise<Interview> => {
    return request<Interview>(`/candidate/interviews/${interviewId}/request-reschedule`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};

