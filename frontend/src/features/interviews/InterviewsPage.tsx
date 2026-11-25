import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import './InterviewsPage.css';
import { AdminInterviewsPage } from './components/AdminInterviewsPage';
import { Interview, Application, InterviewEvaluation, User } from '@/types';
import { interviewApi, applicationApi, userApi, ScheduleInterviewRequest } from '@/api';

export const InterviewsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const scheduleAppIdParam = searchParams.get('scheduleAppId');

  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviewers, setInterviewers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.all([
      interviewApi.getAdminInterviews().catch((err) => {
        console.warn('Could not load interviews:', err);
        return [];
      }),
      applicationApi.getAdminApplications({ size: 200 }).catch((err) => {
        console.warn('Could not load applications for interview scheduling:', err);
        return null;
      }),
      userApi.getAllUsers().catch((err) => {
        console.warn('Could not load users for interviewers:', err);
        return [];
      }),
    ])
      .then(([invRes, appRes, userRes]) => {
        if (!isMounted) return;
        if (invRes && Array.isArray(invRes)) setInterviews(invRes);
        if (appRes && appRes.content) setApplications(appRes.content);
        if (userRes && Array.isArray(userRes)) {
          setInterviewers(
            userRes.filter((u) => {
              const r = typeof (u as any).role === 'object' ? (u as any).role?.name : u.role;
              return r === 'ROLE_LEADER' || r === 'ROLE_ADMIN' || r === 'ROLE_INTERVIEWER';
            })
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleAddInterview = async (req: ScheduleInterviewRequest) => {
    const created = await interviewApi.scheduleInterview(req);
    setInterviews((prev) => [created, ...prev]);
  };

  const handleSaveEvaluation = async (interviewId: number, evaluation: InterviewEvaluation) => {
    await interviewApi.evaluateInterview(interviewId, evaluation);
    setInterviews((prev) =>
      prev.map((inv) =>
        inv.id === interviewId ? { ...inv, status: 'COMPLETED', evaluation } : inv
      )
    );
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
          onSaveEvaluation={handleSaveEvaluation}
        />
      )}
    </div>
  );
};

export default InterviewsPage;
