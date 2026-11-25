import React, { useState, useEffect } from 'react';
import './ApplicationsPage.css';
import { AdminKanbanPage } from './components/AdminKanbanPage';
import { Application, ApplicationStatus, Interview, Job } from '@/types';
import { applicationApi, interviewApi, jobApi } from '@/api';

export const ApplicationsPage: React.FC = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchApplications = () => {
    Promise.all([
      applicationApi.getAdminApplications({ size: 200 }).catch((err) => {
        console.warn('Could not load applications:', err);
        return null;
      }),
      jobApi.getAdminJobs({ size: 100 }).catch((err) => {
        console.warn('Could not load jobs:', err);
        return null;
      }),
      interviewApi.getAdminInterviews().catch(() => []),
    ])
      .then(([appRes, jobRes, invRes]) => {
        setApplications(appRes?.content || []);
        setJobs(jobRes?.content || []);
        setInterviews(Array.isArray(invRes) ? invRes : []);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    setLoading(true);
    fetchApplications();
  }, []);

  const handleUpdateStatus = async (
    appId: number,
    toStatus: ApplicationStatus,
    reason?: string,
    note?: string
  ) => {
    const updated = await applicationApi.updateStatus(appId, {
      toStatus,
      rejectionReason: reason,
      note,
    });
    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? updated : app))
    );
  };

  const handleAssignLeader = async (appId: number, leaderId: number, note?: string) => {
    const updated = await applicationApi.assignLeader(appId, leaderId, note);
    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? updated : app))
    );
  };

  const handleLeaderReview = async (appId: number, approved: boolean, note?: string) => {
    const updated = await applicationApi.leaderReview(appId, approved, note);
    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? updated : app))
    );
  };

  return (
    <div className="applications-page-container">
      {loading ? (
        <div className="min-h-[500px] flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          <p className="text-xs text-slate-500 font-medium">Đang tải dữ liệu Pipeline từ hệ thống...</p>
        </div>
      ) : (
        <AdminKanbanPage
          applications={applications}
          jobs={jobs}
          interviews={interviews}
          onUpdateStatus={handleUpdateStatus}
          onAssignLeader={handleAssignLeader}
          onLeaderReview={handleLeaderReview}
        />
      )}
    </div>
  );
};

export default ApplicationsPage;
