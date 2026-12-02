import { request } from './client';
import {
  LeaderAvailabilityExceptionItem,
  LeaderInterviewSlot,
  LeaderWeekAvailability,
  WeeklyScheduleDay,
} from '../types';

export interface CreateLeaderSlotRequest {
  slotDate: string;
  startTime: string;
  endTime: string;
  note?: string;
}

export interface CreateAvailabilityExceptionRequest {
  exceptionDate: string;
  exceptionType: 'AVAILABLE' | 'BUSY';
  isFullDay?: boolean;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

export const leaderSlotApi = {
  getMyWeekAvailability: async (
    weekStart?: string,
    leaderId?: number
  ): Promise<LeaderWeekAvailability> => {
    return request<LeaderWeekAvailability>('/admin/leader-slots/my', {
      method: 'GET',
      params: {
        ...(weekStart ? { weekStart } : {}),
        ...(leaderId ? { leaderId } : {}),
      },
    });
  },

  getAvailableSlots: async (leaderId: number): Promise<LeaderInterviewSlot[]> => {
    return request<LeaderInterviewSlot[]>('/admin/leader-slots/available', {
      method: 'GET',
      params: { leaderId },
    });
  },

  getWeeklySchedule: async (leaderId?: number): Promise<WeeklyScheduleDay[]> => {
    return request<WeeklyScheduleDay[]>('/admin/leader-slots/weekly-schedule', {
      method: 'GET',
      params: leaderId ? { leaderId } : undefined,
    });
  },

  saveWeeklySchedule: async (days: WeeklyScheduleDay[]): Promise<WeeklyScheduleDay[]> => {
    return request<WeeklyScheduleDay[]>('/admin/leader-slots/weekly-schedule', {
      method: 'PUT',
      body: JSON.stringify({ days }),
    });
  },

  createException: async (
    data: CreateAvailabilityExceptionRequest
  ): Promise<LeaderAvailabilityExceptionItem> => {
    return request<LeaderAvailabilityExceptionItem>('/admin/leader-slots/exceptions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteException: async (id: number): Promise<void> => {
    return request<void>(`/admin/leader-slots/exceptions/${id}`, {
      method: 'DELETE',
    });
  },

  createSlot: async (data: CreateLeaderSlotRequest): Promise<LeaderAvailabilityExceptionItem> => {
    return request<LeaderAvailabilityExceptionItem>('/admin/leader-slots', {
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
