import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Info,
  Search,
  FileText,
  ExternalLink,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Application, Job, JobStatus } from '@/types';
import { applicationApi, jobApi } from '@/api';
import { resolveFileUrl } from '@/utils/applicationStatus';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

const formatDate = (val?: string) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
};

const formatSalary = (job: Job) => {
  if (job.isSalaryNegotiable || (!job.salaryMin && !job.salaryMax)) return 'Thỏa thuận';
  const min = job.salaryMin ? `${Math.round(job.salaryMin / 1000000)}tr` : '';
  const max = job.salaryMax ? `${Math.round(job.salaryMax / 1000000)}tr` : '';
  return min && max ? `${min} - ${max}` : min || max || 'Thỏa thuận';
};

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentRole } = useAuth();
  const canApproveOrCloseJob = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER'].includes(currentRole || '');

  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [tab, setTab] = useState<'ALL' | 'SCREENING' | 'CV_PASSED' | 'INTERVIEWING' | 'RESULT'>('ALL');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const loadJobDetail = useCallback((showSpinner = true) => {
    if (!id) return;
    if (showSpinner) setLoading(true);
    Promise.all([
      jobApi.getAdminJobById(Number(id)),
      applicationApi.getAdminApplications({ jobId: Number(id), size: 200 }).catch(() => null),
    ])
      .then(([jobRes, appRes]) => {
        setJob(jobRes);
        if (appRes?.content) setApplications(appRes.content);
      })
      .catch((err) => {
        console.warn('Could not load job detail:', err);
        if (showSpinner) setJob(null);
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadJobDetail(true);
  }, [loadJobDetail]);

  useRealtimeEvent(
    ['JOB_UPDATED', 'APPLICATION_UPDATED', 'VISIBILITY_SYNC'],
    () => loadJobDetail(false)
  );

  const handleStatusChange = async (nextStatus: JobStatus) => {
    if (!job) return;
    try {
      const updated = await jobApi.updateJobStatus(job.id, nextStatus);
      setJob(updated);
    } catch (err: any) {
      alert(err?.message || 'Không thể cập nhật trạng thái yêu cầu');
    }
  };

  const tabCounts = useMemo(() => {
    const screening = applications.filter(
      (a) => a.currentStatus === 'APPLIED' || a.currentStatus === 'SENT_TO_LEADER' || a.currentStatus === 'SCREENING'
    ).length;
    const cvPassed = applications.filter((a) => a.currentStatus === 'PENDING_SCHEDULE').length;
    const interviewing = applications.filter(
      (a) => a.currentStatus === 'INTERVIEW_SCHEDULED' || a.currentStatus === 'INTERVIEW'
    ).length;
    const result = applications.filter(
      (a) =>
        a.currentStatus === 'INTERVIEW_PASSED' ||
        a.currentStatus === 'OFFER' ||
        a.currentStatus === 'HIRED' ||
        a.currentStatus === 'REJECTED'
    ).length;
    return { all: applications.length, screening, cvPassed, interviewing, result };
  }, [applications]);

  const filteredApps = useMemo(() => {
    return applications.filter((a) => {
      if (tab === 'SCREENING') {
        if (a.currentStatus !== 'APPLIED' && a.currentStatus !== 'SENT_TO_LEADER' && a.currentStatus !== 'SCREENING')
          return false;
      } else if (tab === 'CV_PASSED') {
        if (a.currentStatus !== 'PENDING_SCHEDULE') return false;
      } else if (tab === 'INTERVIEWING') {
        if (a.currentStatus !== 'INTERVIEW_SCHEDULED' && a.currentStatus !== 'INTERVIEW') return false;
      } else if (tab === 'RESULT') {
        if (
          a.currentStatus !== 'INTERVIEW_PASSED' &&
          a.currentStatus !== 'OFFER' &&
          a.currentStatus !== 'HIRED' &&
          a.currentStatus !== 'REJECTED'
        )
          return false;
      }

      if (keyword.trim()) {
        const kw = keyword.toLowerCase();
        const matchName = (a.candidate?.fullName || '').toLowerCase().includes(kw);
        const matchEmail = (a.candidate?.email || '').toLowerCase().includes(kw);
        const matchPhone = (a.candidate?.phone || '').toLowerCase().includes(kw);
        if (!matchName && !matchEmail && !matchPhone) return false;
      }
      return true;
    });
  }, [applications, tab, keyword]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredApps.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hiredCount = applications.filter((a) => a.currentStatus === 'HIRED').length;

  const getJobStatusPill = (status: JobStatus) => {
    switch (status) {
      case 'PUBLISHED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Đang tuyển
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Chờ duyệt
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Từ chối
          </span>
        );
      case 'CLOSED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Đóng yêu cầu
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
            Bản nháp
          </span>
        );
    }
  };

  const getAppStatusBadge = (status: string) => {
    switch (status) {
      case 'HIRED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ● Trúng tuyển
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            ● Từ chối
          </span>
        );
      case 'INTERVIEW_PASSED':
      case 'OFFER':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            ● Đạt phỏng vấn
          </span>
        );
      case 'INTERVIEW_SCHEDULED':
      case 'INTERVIEW':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            ● Chờ phỏng vấn
          </span>
        );
      case 'PENDING_SCHEDULE':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
            ● Đã đạt CV
          </span>
        );
      case 'SENT_TO_LEADER':
      case 'SCREENING':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            ● Leader đánh giá
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
            ● Chờ duyệt CV
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-indigo-600" />
        <p className="text-xs text-slate-500">Đang tải chi tiết yêu cầu tuyển dụng...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-base font-bold text-slate-800">Không tìm thấy yêu cầu tuyển dụng</p>
        <Link to="/admin/jobs" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Quay lại danh sách yêu cầu
        </Link>
      </div>
    );
  }

  const reqCode = job.requestCode || `RR-${job.id}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate('/admin/jobs')}
            className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors"
            title="Quay lại danh sách"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Chi tiết yêu cầu</h1>
            <div className="flex items-center gap-2 mt-1">
              {getJobStatusPill(job.status)}
              <span className="text-xs font-mono text-slate-500">• {reqCode}</span>
            </div>
          </div>
        </div>

        {canApproveOrCloseJob && (
          <div className="flex flex-wrap items-center gap-2">
            {job.quantity > 0 && hiredCount >= job.quantity && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                Đã tuyển đủ {hiredCount}/{job.quantity} chỉ tiêu
              </span>
            )}
            {job.status !== 'PUBLISHED' && (
              <button
                type="button"
                disabled={job.quantity > 0 && hiredCount >= job.quantity}
                onClick={() => handleStatusChange('PUBLISHED')}
                title={
                  job.quantity > 0 && hiredCount >= job.quantity
                    ? 'Đã tuyển đủ chỉ tiêu. Hãy tăng số lượng cần tuyển ở trang Quản lý tuyển dụng trước khi mở lại.'
                    : undefined
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{job.status === 'CLOSED' ? 'Mở lại tuyển dụng' : 'Duyệt & Đăng tuyển'}</span>
              </button>
            )}
            {job.status === 'PENDING_APPROVAL' && (
              <button
                type="button"
                onClick={() => handleStatusChange('REJECTED')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Từ chối</span>
              </button>
            )}
            {job.status === 'PUBLISHED' && (
              <button
                type="button"
                onClick={() => handleStatusChange('CLOSED')}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Đóng yêu cầu
              </button>
            )}
          </div>
        )}
      </div>

      {/* Request Summary Info Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Info className="w-4 h-4 text-indigo-600" />
            <span>Thông tin yêu cầu</span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
          >
            <span>{expanded ? 'Thu gọn' : 'Xem đầy đủ'}</span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
          <div>
            <div className="text-slate-400">Vị trí / Mã</div>
            <div className="font-bold text-slate-900 mt-1 text-sm">{job.title}</div>
            <div className="font-mono text-[11px] text-slate-500 mt-0.5">({reqCode})</div>
          </div>

          <div>
            <div className="text-slate-400">Số lượng / Lương</div>
            <div className="mt-1 font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <span>
                {String(hiredCount).padStart(2, '0')}/{String(job.quantity || 1).padStart(2, '0')}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-indigo-600">{formatSalary(job)}</span>
            </div>
          </div>

          <div>
            <div className="text-slate-400">Người tạo / Ngày</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {(job.createdBy?.fullName || 'S').charAt(0).toUpperCase()}
              </span>
              <span className="font-bold text-slate-800">
                {job.createdBy?.fullName || 'System Admin'}
              </span>
              <span className="text-slate-400">• {formatDate(job.createdAt)}</span>
            </div>
          </div>

          <div>
            <div className="text-slate-400">Trạng thái</div>
            <div className="mt-1">{getJobStatusPill(job.status)}</div>
          </div>
        </div>

        {expanded && (
          <div className="pt-4 border-t border-slate-100 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div>
                <span className="text-slate-400">Phòng ban</span>
                <p className="font-bold text-slate-800 mt-0.5">{job.department?.name || '-'}</p>
              </div>
              <div>
                <span className="text-slate-400">Cấp bậc</span>
                <p className="font-bold text-slate-800 mt-0.5">{job.jobLevel}</p>
              </div>
              <div>
                <span className="text-slate-400">Địa điểm</span>
                <p className="font-bold text-slate-800 mt-0.5">{job.location}</p>
              </div>
              <div>
                <span className="text-slate-400">Hạn nộp</span>
                <p className="font-bold text-slate-800 mt-0.5">{formatDate(job.deadline)}</p>
              </div>
            </div>

            <div>
              <h3 className="font-bold text-slate-800 mb-1">Mô tả công việc</h3>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">
                {job.description}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-slate-800 mb-1">Yêu cầu ứng viên</h3>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">
                {job.requirements}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-slate-800 mb-1">Quyền lợi</h3>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">{job.benefits}</p>
            </div>
          </div>
        )}
      </div>

      {/* Candidate Management for This Request */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900">Quản lý ứng viên</h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Nhập họ tên, email, số điện thoại..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-4 border-b border-slate-200 overflow-x-auto text-xs">
          {[
            { key: 'ALL', label: 'Tất cả', count: tabCounts.all },
            { key: 'SCREENING', label: 'Chờ duyệt CV', count: tabCounts.screening },
            { key: 'CV_PASSED', label: 'Đã đạt CV', count: tabCounts.cvPassed },
            { key: 'INTERVIEWING', label: 'Chờ phỏng vấn', count: tabCounts.interviewing },
            { key: 'RESULT', label: 'Kết quả phỏng vấn', count: tabCounts.result },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key as any);
                setPage(1);
              }}
              className={`pb-3 whitespace-nowrap flex items-center gap-1.5 border-b-2 transition-colors font-semibold ${
                tab === t.key
                  ? 'border-indigo-600 text-indigo-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{t.label}</span>
              <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Họ và tên</th>
                <th className="py-3 px-4">Liên hệ</th>
                <th className="py-3 px-4">CV</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Ngày cập nhật</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Chưa có ứng viên nào trong danh mục này.
                  </td>
                </tr>
              ) : (
                paginated.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/admin/candidates/${app.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <span className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {(app.candidate?.fullName || 'U').charAt(0).toUpperCase()}
                        </span>
                        <span className="font-bold text-slate-900 group-hover:text-indigo-600">
                          {app.candidate?.fullName}
                        </span>
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {app.candidate?.phone || '-'}
                      </div>
                      <div className="text-[11px] text-slate-400">{app.candidate?.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <a
                        href={resolveFileUrl(app.resumeUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px]"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[140px]">
                          {app.resumeFilename || 'CV_UngVien.pdf'}
                        </span>
                      </a>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getAppStatusBadge(app.currentStatus)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">{formatDate(app.updatedAt)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/admin/candidates/${app.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                      >
                        <span>Chi tiết</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
          <div>
            Hiển thị{' '}
            <strong>
              {filteredApps.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} -{' '}
              {Math.min(safePage * PAGE_SIZE, filteredApps.length)}
            </strong>{' '}
            trong số <strong>{filteredApps.length}</strong> kết quả
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`w-7 h-7 rounded-full font-bold ${
                    p === safePage ? 'bg-rose-500 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default JobDetailPage;
