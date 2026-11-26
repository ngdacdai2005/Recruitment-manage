import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import './InterviewsPage.css';
import { AdminInterviewsPage } from './components/AdminInterviewsPage';
import { Interview, Application, InterviewEvaluation, User } from '@/types';
import { interviewApi, applicationApi, userApi, ScheduleInterviewRequest } from '@/api';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const InterviewsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const scheduleAppIdParam = searchParams.get('scheduleAppId');

  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviewers, setInterviewers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadAll = useCallback(async () => {
    const [invRes, appRes, reviewerRes] = await Promise.all([
      interviewApi.getAdminInterviews().catch((err) => {
        console.warn('Could not load interviews:', err);
        return null;
      }),
      applicationApi.getAdminApplications({ size: 200 }).catch((err) => {
        console.warn('Could not load applications for interview scheduling:', err);
        return null;
      }),
      applicationApi.getReviewers().catch((err) => {
        console.warn('Could not load reviewers for interviewers:', err);
        return [];
      }),
    ]);

    if (invRes && Array.isArray(invRes)) setInterviews(invRes);
    if (appRes && appRes.content) setApplications(appRes.content);
    if (reviewerRes && Array.isArray(reviewerRes) && reviewerRes.length > 0) {
      setInterviewers(
        reviewerRes.map((r) => ({
          id: r.id,
          email: r.email,
          fullName: r.fullName,
          phone: r.phone,
          avatarUrl: r.avatarUrl,
          role: (r.roleName as any) || 'ROLE_LEADER',
        }))
      );
    } else {
      const userRes = await userApi.getAllUsers().catch(() => []);
      setInterviewers(
        (userRes || []).filter((u) => {
          const r = typeof (u as any).role === 'object' ? (u as any).role?.name : u.role;
          const active = (u as any).isActive ?? true;
          return active && (r === 'ROLE_LEADER' || r === 'ROLE_ADMIN' || r === 'ROLE_INTERVIEWER');
        })
      );
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadAll().finally(() => setLoading(false));
  }, [loadAll]);

  useRealtimeEvent(
    ['INTERVIEW_UPDATED', 'APPLICATION_UPDATED', 'SLOT_UPDATED', 'USER_UPDATED', 'VISIBILITY_SYNC'],
    () => {
      void loadAll();
    }
  );

  const handleAddInterview = async (req: ScheduleInterviewRequest) => {
    const created = await interviewApi.scheduleInterview(req);
    setInterviews((prev) => [created, ...prev]);
    await loadAll();
  };

  const handleRescheduleInterview = async (interviewId: number, req: ScheduleInterviewRequest) => {
    const updated = await interviewApi.rescheduleInterview(interviewId, req);
    setInterviews((prev) => prev.map((inv) => (inv.id === interviewId ? updated : inv)));
    await loadAll();
  };

  const handleCancelInterview = async (interviewId: number, reason?: string) => {
    const updated = await interviewApi.cancelInterview(interviewId, reason);
    setInterviews((prev) => prev.map((inv) => (inv.id === interviewId ? updated : inv)));
    await loadAll();
  };

  const handleSaveEvaluation = async (interviewId: number, evaluation: InterviewEvaluation) => {
    await interviewApi.evaluateInterview(interviewId, evaluation);
    await loadAll();
  };

  return (
    <div className="interviews-page-container">
      {loading ? (
        <div className="min-h-[500px] flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          <p className="text-xs text-slate-500 font-medium">Đang tải lịch phỏng vấn...</p>
        </div>
      ) : (
        <AdminInterviewsPage
          interviews={interviews}
          applications={applications}
          interviewers={interviewers}
          initialSearch={initialSearch}
          initialScheduleAppId={scheduleAppIdParam ? Number(scheduleAppIdParam) : undefined}
          onAddInterview={handleAddInterview}
          onRescheduleInterview={handleRescheduleInterview}
          onCancelInterview={handleCancelInterview}
          onSaveEvaluation={handleSaveEvaluation}
        />
      )}
    </div>
  );
};

export default InterviewsPage;
