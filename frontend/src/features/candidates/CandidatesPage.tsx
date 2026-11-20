import React, { useState, useEffect } from 'react';
import './CandidatesPage.css';
import { AdminCandidatesPage } from './components/AdminCandidatesPage';
import { Application, ApplicationStatus, Job } from '@/types';
import { applicationApi, jobApi } from '@/api';

export const CandidatesPage: React.FC = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchApplications = () => {
    Promise.all([
      applicationApi.getAdminApplications({ size: 100 }).catch(err => {
        console.warn('Could not load candidates:', err);
        return null;
      }),
      jobApi.getAdminJobs({ size: 100 }).catch(err => {
        console.warn('Could not load jobs:', err);
        return null;
      })
    ]).then(([appRes, jobRes]) => {
      if (appRes && appRes.content) {
        setApplications(appRes.content);
      } else {
        setApplications([]);
      }
      if (jobRes && jobRes.content) {
        setJobs(jobRes.content);
      } else {
        setJobs([]);
      }
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(() => {
    setLoading(true);
    fetchApplications();
  }, []);

  const handleUpdateStatus = async (appId: number, toStatus: ApplicationStatus, reason?: string) => {
    try {
      await applicationApi.updateStatus(appId, { toStatus, rejectionReason: reason });
      setApplications(prev =>
        prev.map(app => (app.id === appId ? { ...app, currentStatus: toStatus, rejectionReason: reason || app.rejectionReason } : app))
      );
    } catch (err: any) {
      console.warn('Backend update candidate status failed:', err);
      const msg = err.response?.data?.message || err.message || 'Không thể cập nhật trạng thái hồ sơ';
      throw new Error(msg);
    }
  };

  const handleAssignLeader = async (appId: number, leaderId: number, note?: string) => {
    try {
      const updated = await applicationApi.assignLeader(appId, leaderId, note);
      setApplications(prev =>
        prev.map(app => (app.id === appId ? { 
          ...app, 
          currentStatus: 'SENT_TO_LEADER', 
          assignedLeader: updated.assignedLeader 
        } : app))
      );
    } catch (err: any) {
      console.warn('Backend assign leader failed:', err);
      const msg = err.response?.data?.message || err.message || 'Không thể chỉ định Leader thẩm định';
      throw new Error(msg);
    }
  };

  const handleLeaderReview = async (appId: number, approved: boolean, note?: string) => {
    try {
      const updated = await applicationApi.leaderReview(appId, approved, note);
      setApplications(prev =>
        prev.map(app => (app.id === appId ? { 
          ...app, 
          currentStatus: updated.currentStatus, 
          leaderReviewNote: updated.leaderReviewNote,
          rejectionReason: updated.rejectionReason 
        } : app))
      );
    } catch (err: any) {
      console.warn('Backend leader review failed:', err);
      const msg = err.response?.data?.message || err.message || 'Không thể gửi kết quả đánh giá của Leader';
      throw new Error(msg);
    }
  };

  return (
    <div className="candidates-page-container">
      {loading ? (
        <div className="min-h-[500px] flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          <p className="text-xs text-slate-500 font-medium">Đang tải danh sách hồ sơ ứng viên...</p>
        </div>
      ) : (
        <AdminCandidatesPage 
          applications={applications} 
          jobs={jobs}
          onUpdateStatus={handleUpdateStatus}
          onAssignLeader={handleAssignLeader}
          onLeaderReview={handleLeaderReview}
        />
      )}
    </div>
  );
};

export default CandidatesPage;
