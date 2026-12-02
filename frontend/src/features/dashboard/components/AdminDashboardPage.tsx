import React from 'react';
import {
  FileText,
  Users,
  Calendar,
  Award,
  ExternalLink,
  Kanban,
  ShieldCheck,
} from 'lucide-react';
import { DashboardStats, Application } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { Link } from 'react-router-dom';
import { TodayInterviewsCard } from './TodayInterviewsCard';
import { TopPositionsCard } from './TopPositionsCard';

interface AdminDashboardPageProps {
  stats: DashboardStats;
  recentApplications?: Application[];
  onNavigateTab: (tab: string) => void;
}

const formatDate = (val?: string) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  stats,
  onNavigateTab,
}) => {
  const { currentUser, currentRole, hasPermission, hasAnyPermission } = useAuth();

  const canAccessPipeline = hasAnyPermission(['application:read', 'application:read:all']);
  const canAccessJobs = hasPermission('job:read');
  const canViewInterviews = hasAnyPermission(['interview:read', 'interview:read:all']);

  const roleLabel =
    currentUser?.roleDisplayName ||
    (currentRole === 'ROLE_ADMIN' || currentRole === 'ROLE_SUPER_ADMIN'
      ? 'Admin'
      : currentRole === 'ROLE_HR' || currentRole === 'ROLE_HR_MANAGER'
      ? 'HR'
      : currentRole === 'ROLE_LEADER' || currentRole === 'ROLE_INTERVIEWER'
      ? 'Leader'
      : currentRole || 'Admin');

  const totalJobs = stats.totalJobs ?? stats.totalPublishedJobs;
  const sb = stats.statusBreakdown || {};

  // Combine current enum + backward compatible counts
  const appliedCount = sb.APPLIED || 0;
  const leaderReviewCount = (sb.SENT_TO_LEADER || 0) + (sb.SCREENING || 0) + (sb.ASSESSMENT || 0);
  const pendingScheduleCount = sb.PENDING_SCHEDULE || 0;
  const interviewScheduledCount = (sb.INTERVIEW_SCHEDULED || 0) + (sb.INTERVIEW || 0);
  const interviewPassedCount = (sb.INTERVIEW_PASSED || 0) + (sb.OFFER || 0);
  const hiredCount = sb.HIRED || 0;
  const rejectedCount = sb.REJECTED || 0;

  const candidateRows = [
    { label: 'Chờ duyệt CV', count: appliedCount, color: 'bg-amber-500' },
    { label: 'Leader đánh giá', count: leaderReviewCount, color: 'bg-orange-500' },
    { label: 'Chờ lập lịch PV', count: pendingScheduleCount, color: 'bg-sky-500' },
    { label: 'Chờ phỏng vấn', count: interviewScheduledCount, color: 'bg-indigo-600' },
    { label: 'Đạt phỏng vấn', count: interviewPassedCount, color: 'bg-blue-600' },
    { label: 'Trúng tuyển', count: hiredCount, color: 'bg-emerald-500' },
    { label: 'Không đạt', count: rejectedCount, color: 'bg-rose-500' },
  ];
  const maxCand = Math.max(1, ...candidateRows.map((r) => r.count));

  const jb = stats.jobStatusBreakdown || {};
  const jobRows = [
    { label: 'Đang tuyển', count: jb.PUBLISHED ?? stats.totalPublishedJobs ?? 0, color: 'bg-emerald-500' },
    { label: 'Chờ duyệt', count: jb.PENDING_APPROVAL ?? 0, color: 'bg-amber-500' },
    { label: 'Từ chối', count: jb.REJECTED ?? stats.rejectedJobs ?? 0, color: 'bg-rose-500' },
    { label: 'Đóng yêu cầu', count: jb.CLOSED ?? stats.closedJobs ?? 0, color: 'bg-slate-500' },
  ];
  const maxJob = Math.max(1, ...jobRows.map((r) => r.count));

  const srcEntries = Object.entries(
    stats.sourceBreakdown || {
      'Website công ty': 0,
      LinkedIn: 0,
      TopCV: 0,
      'Giới thiệu nội bộ': 0,
      Khác: 0,
    }
  );
  const totalSourceApps = Math.max(
    1,
    srcEntries.reduce((acc, [, v]) => acc + v, 0)
  );

  const recentJobs = stats.recentJobs || [];

  const getJobStatusBadge = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Đang tuyển
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            Chờ duyệt
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            Từ chối
          </span>
        );
      case 'CLOSED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
            Đóng yêu cầu
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Xin chào,{' '}
            <span className="text-indigo-600">{currentUser?.fullName || 'Quản trị viên'}</span>
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>Vai trò: {roleLabel}</span>
          </div>
        </div>

        {canAccessPipeline && (
          <button
            onClick={() => onNavigateTab('admin-pipeline')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Kanban className="w-4 h-4" />
            <span>Mở Kanban Pipeline</span>
          </button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Yêu cầu tuyển dụng
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalJobs}</div>
            <div className="text-[11px] text-indigo-600 font-semibold mt-0.5">
              Đang tuyển: {stats.totalPublishedJobs}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Ứng viên
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {stats.totalApplications}
            </div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
              Đang phỏng vấn: {interviewScheduledCount}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Phỏng vấn hôm nay
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {stats.interviewsToday ?? 0}
            </div>
            <div className="text-[11px] text-amber-600 font-semibold mt-0.5">
              Tổng lịch: {stats.totalInterviews} cuộc
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Trúng tuyển
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{stats.totalHired}</div>
            <div className="text-[11px] text-rose-500 font-semibold mt-0.5">
              Từ chối: {stats.rejectedApplications ?? rejectedCount}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Yêu cầu theo trạng thái */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Yêu cầu theo trạng thái</h2>
          <div className="space-y-3.5">
            {jobRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">{row.label}</span>
                  <span className="font-bold text-slate-900">{row.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all`}
                    style={{ width: `${Math.round((row.count / maxJob) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Ứng viên theo trạng thái */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Ứng viên theo trạng thái</h2>
          <div className="space-y-2.5">
            {candidateRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">{row.label}</span>
                  <span className="font-bold text-slate-900">{row.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all`}
                    style={{ width: `${Math.round((row.count / maxCand) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 3: Nguồn ứng viên */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Nguồn ứng viên</h2>
          <div className="space-y-3">
            {srcEntries.map(([source, count]) => {
              const pct = Math.round((count / totalSourceApps) * 100);
              return (
                <div key={source} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">{source}</span>
                    <span className="font-bold text-slate-900">{pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Recruitment Requests Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Yêu cầu tuyển dụng gần đây</h2>
          {canAccessJobs && (
            <Link
              to="/admin/jobs"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Xem tất cả
            </Link>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">STT</th>
                <th className="py-3 px-4">Mã</th>
                <th className="py-3 px-4">Vị trí</th>
                <th className="py-3 px-4 text-center">Số lượng</th>
                <th className="py-3 px-4 text-center">Đã tuyển</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Ngày tạo</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {recentJobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Chưa có yêu cầu tuyển dụng nào.
                  </td>
                </tr>
              ) : (
                recentJobs.map((job, idx) => (
                  <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-500">{idx + 1}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600">
                      <Link to={`/admin/jobs/${job.id}`} className="hover:underline">
                        {job.requestCode || `RR-${job.id}`}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{job.title}</div>
                      <div className="text-[11px] text-slate-400">{job.jobLevel}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                      {job.quantity}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-amber-600">
                      {job.hiredCount}
                    </td>
                    <td className="py-3.5 px-4">{getJobStatusBadge(job.status)}</td>
                    <td className="py-3.5 px-4 text-slate-500">{formatDate(job.createdAt)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/admin/jobs/${job.id}`}
                        className="inline-flex p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Xem chi tiết yêu cầu"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Row: Today's Interviews & Top Recruited Positions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TodayInterviewsCard
          interviews={stats.todayInterviews || []}
          canViewInterviews={canViewInterviews}
        />
        <TopPositionsCard positions={stats.topPositions || []} />
      </div>
    </div>
  );
};
