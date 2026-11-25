import React from 'react';
import {
  FileText,
  Clock,
  Calendar,
  Bookmark,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Application, Interview } from '@/types';
import { useAuth } from '@/context/AuthContext';
import {
  formatViDate,
  formatViDateTime,
  getApplicationStatusMeta,
} from '@/utils/applicationStatus';

interface CandidateDashboardProps {
  applications: Application[];
  interviews: Interview[];
  onViewTracking: (app: Application) => void;
  onNavigateTab: (tab: string) => void;
}

export const CandidateDashboard: React.FC<CandidateDashboardProps> = ({
  applications,
  interviews,
  onViewTracking,
  onNavigateTab,
}) => {
  const { currentUser, savedJobIds } = useAuth();

  const myApplications = applications.filter(
    (app) =>
      !currentUser?.email ||
      app.candidate.email.toLowerCase() === currentUser.email.toLowerCase()
  );

  const inProgressCount = myApplications.filter(
    (a) => getApplicationStatusMeta(a.currentStatus).isInProgress
  ).length;

  const pendingInterviews = interviews.filter(
    (i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">
            Candidate Portal
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Xin chào, {currentUser?.fullName || 'Ứng viên'}! 👋
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl font-light">
            Theo dõi trạng thái tiến độ hồ sơ ứng tuyển, cập nhật lịch phỏng vấn và quản lý CV cá nhân thuận tiện, minh bạch.
          </p>
        </div>
      </div>

      {/* 4 Quick Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('candidate-applications')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-colors flex items-center gap-4 text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{myApplications.length}</div>
            <div className="text-xs text-slate-500 font-medium">Hồ sơ đã ứng tuyển</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('candidate-applications')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-amber-300 transition-colors flex items-center gap-4 text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{inProgressCount}</div>
            <div className="text-xs text-slate-500 font-medium">Đang trong quy trình</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('candidate-interviews')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-emerald-300 transition-colors flex items-center gap-4 text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{pendingInterviews.length}</div>
            <div className="text-xs text-slate-500 font-medium">Lịch phỏng vấn sắp tới</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('candidate-saved-jobs')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-purple-300 transition-colors flex items-center gap-4 text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Bookmark className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{savedJobIds.length}</div>
            <div className="text-xs text-slate-500 font-medium">Việc làm đã lưu</div>
          </div>
        </button>
      </div>

      {/* Main Sections: Recent Applications & Upcoming Interviews */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Application Progress */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Tiến trình hồ sơ ứng tuyển</h2>
            <button
              onClick={() => onNavigateTab('candidate-applications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {myApplications.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-500">Bạn chưa nộp hồ sơ ứng tuyển vị trí nào.</p>
              <button
                onClick={() => onNavigateTab('jobs')}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl"
              >
                Khám phá việc làm ngay
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myApplications.map((app) => {
                const statusMeta = getApplicationStatusMeta(app.currentStatus);
                return (
                  <div
                    key={app.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-indigo-200 transition-colors"
                  >
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                        {app.job?.department?.name || 'Phòng ban'}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900">{app.job?.title}</h3>
                      <div className="text-xs text-slate-400">
                        Nộp ngày: {formatViDate(app.createdAt)} • File: {app.resumeFilename || 'CV.pdf'}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                      <span className={`text-xs font-bold px-3 py-1 rounded-full ${statusMeta.badgeClass}`}>
                        {statusMeta.label}
                      </span>

                      <button
                        onClick={() => onViewTracking(app)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors flex items-center gap-1"
                      >
                        <span>Theo dõi</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Upcoming Interview Card & Quick Action */}
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                Lịch phỏng vấn sắp diễn ra
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('candidate-interviews')}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Chi tiết
              </button>
            </div>

            {pendingInterviews.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Hiện chưa có lịch phỏng vấn mới.</p>
            ) : (
              <div className="space-y-3">
                {pendingInterviews.map((inv) => {
                  const interviewerName = inv.interviewer?.fullName || inv.interviewerName || 'Hội đồng phỏng vấn';
                  const jobTitle = inv.application?.job?.title || inv.jobTitle || 'Vị trí ứng tuyển';
                  return (
                    <div key={inv.id} className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-indigo-800">
                        <span>
                          {inv.interviewType} ({inv.durationMinutes || 60} phút)
                        </span>
                        <span>{inv.scheduledAt ? formatViDateTime(inv.scheduledAt) : 'Chưa xếp lịch'}</span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">{jobTitle}</div>
                      <div className="text-xs text-slate-600">Người phỏng vấn: {interviewerName}</div>
                      {inv.locationOrLink && (
                        inv.interviewType === 'ONLINE' && inv.locationOrLink.startsWith('http') ? (
                          <a
                            href={inv.locationOrLink}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg shadow-sm transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Tham gia phỏng vấn</span>
                          </a>
                        ) : (
                          <div className="text-[11px] text-slate-600 font-medium">
                            Địa điểm: {inv.locationOrLink}
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
