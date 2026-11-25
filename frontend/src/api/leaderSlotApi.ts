import { request } from './client';
import { LeaderInterviewSlot, LeaderSlotSummary } from '../types';

export interface CreateLeaderSlotRequest {
  slotDate: string;
  startTime: string;
  endTime: string;
  note?: string;
}

export const leaderSlotApi = {
  getMySlots: async (leaderId?: number): Promise<LeaderSlotSummary> => {
    return request<LeaderSlotSummary>('/admin/leader-slots/my', {
      method: 'GET',
      params: leaderId ? { leaderId } : undefined,
    });
  },

  getAvailableSlots: async (leaderId: number): Promise<LeaderInterviewSlot[]> => {
    return request<LeaderInterviewSlot[]>('/admin/leader-slots/available', {
      method: 'GET',
      params: { leaderId },
    });
  },

  createSlot: async (data: CreateLeaderSlotRequest): Promise<LeaderInterviewSlot> => {
    return request<LeaderInterviewSlot>('/admin/leader-slots', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteSlot: async (id: number): Promise<void> => {
    return request<void>(`/admin/leader-slots/${id}`, {
      method: 'DELETE',
    });
  },
};
