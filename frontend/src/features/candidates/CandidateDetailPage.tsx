import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  Mail,
  Phone,
  FileText,
  ExternalLink,
  Download,
  Trash2,
  Calendar,
  CheckCircle2,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Application, ApplicationHistory, Interview } from '@/types';
import { applicationApi, interviewApi } from '@/api';
import { resolveFileUrl } from '@/utils/applicationStatus';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

const formatDate = (val?: string) => {
  if (!val) return 'Chưa cập nhật';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
};

const formatDateTime = (val?: string) => {
  if (!val) return 'Chưa cập nhật';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.replace('T', ' ');
  return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const formatCurrency = (amount?: number) => {
  if (!amount) return 'Chưa cập nhật';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

export const CandidateDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser, hasPermission, hasAnyPermission } = useAuth();

  const canDeleteApplication = hasPermission('application:delete');
  const canScheduleInterview = hasPermission('interview:create');
  const canSendOffer = hasPermission('application:send_offer');
  const canHire = hasPermission('application:hire');
  const canLeaderReviewBase = hasAnyPermission(['application:leader_review', 'application:leader_review:any']);
  const canReviewAny = hasPermission('application:leader_review:any');

  const [application, setApplication] = useState<Application | null>(null);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [history, setHistory] = useState<ApplicationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'GENERAL' | 'INTERVIEWS' | 'EVALUATION'>('GENERAL');

  const [leaderNote, setLeaderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = useCallback(async (showSpinner = true) => {
    if (!id) return;
    if (showSpinner) setLoading(true);
    try {
      const [appRes, invRes, histRes] = await Promise.all([
        applicationApi.getAdminApplicationById(Number(id)),
        interviewApi.getInterviewsByApplication(Number(id)).catch(() => []),
        applicationApi.getApplicationTracking(Number(id)).catch(() => []),
      ]);
      setApplication(appRes);
      setInterviews(invRes || []);
      setHistory(histRes || []);
    } catch (err) {
      console.warn('Could not load candidate detail:', err);
      if (showSpinner) setApplication(null);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail(true);
  }, [loadDetail]);

  useRealtimeEvent(
    ['APPLICATION_UPDATED', 'INTERVIEW_UPDATED', 'VISIBILITY_SYNC'],
    () => {
      void loadDetail(false);
    }
  );

  const handleDelete = async () => {
    if (!application) return;
    if (!window.confirm(`Xác nhận xóa hồ sơ ứng viên "${application.candidate?.fullName}"?`)) return;
    try {
      await applicationApi.deleteApplication(application.id);
      navigate('/admin/candidates');
    } catch (err: any) {
      alert(err?.message || 'Không thể xóa hồ sơ ứng viên');
    }
  };

  const handleLeaderReview = async (approved: boolean) => {
    if (!application) return;
    setSubmitting(true);
    try {
      const updated = await applicationApi.leaderReview(application.id, approved, leaderNote);
      setApplication(updated);
      setLeaderNote('');
      await loadDetail();
    } catch (err: any) {
      alert(err?.message || 'Không thể lưu đánh giá');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHire = async () => {
    if (!application) return;
    if (!window.confirm(`Xác nhận tuyển dụng ${application.candidate?.fullName} và tự động khởi tạo Hồ sơ nhân sự?`)) return;
    setSubmitting(true);
    try {
      const updated = await applicationApi.updateStatus(application.id, {
        toStatus: 'HIRED',
        note: 'Hoàn tất tuyển dụng và tự động khởi tạo hồ sơ nhân sự.',
      });
      setApplication(updated);
      await loadDetail(false);
      if (updated?.job?.status === 'CLOSED') {
        alert(`Tuyển dụng thành công ${application.candidate?.fullName}! Yêu cầu tuyển dụng "${updated.job.title}" đã đủ chỉ tiêu và được tự động đóng.`);
      }
    } catch (err: any) {
      alert(err?.message || 'Không thể hoàn tất tuyển dụng');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-indigo-600" />
        <p className="text-xs text-slate-500">Đang tải chi tiết hồ sơ ứng viên...</p>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-base font-bold text-slate-800">Không tìm thấy hồ sơ ứng viên</p>
        <Link
          to="/admin/candidates"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          Quay lại danh sách ứng viên
        </Link>
      </div>
    );
  }

  const initials = (application.candidate?.fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  const getStatusChip = (status: string) => {
    switch (status) {
      case 'HIRED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ● Đã tuyển dụng
          </span>
        );
      case 'INTERVIEW_PASSED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            ● Đạt phỏng vấn
          </span>
        );
      case 'OFFER':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200">
            ● Đã gửi Offer
          </span>
        );
      case 'WITHDRAWN':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
            ● Ứng viên rút đơn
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
            ● Chờ lập lịch PV
          </span>
        );
      case 'SENT_TO_LEADER':
      case 'SCREENING':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            ● Leader đánh giá CV
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            ● Không đạt / Từ chối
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Breadcrumb & Back */}
      <div className="space-y-1">
        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <Link to="/admin/dashboard" className="hover:text-slate-700">
            Tuyển dụng
          </Link>
          <span>/</span>
          <Link to="/admin/candidates" className="hover:text-slate-700">
            Ứng viên
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold">Chi tiết ứng viên</span>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/candidates')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
      </div>

      {/* Top Status & Delete Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {getStatusChip(application.currentStatus)}
          <span className="text-xs text-slate-500 font-medium">
            Mã ứng viên: <strong className="text-slate-800">{application.id}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {canScheduleInterview && application.currentStatus === 'PENDING_SCHEDULE' && (
            <button
              type="button"
              onClick={() => navigate(`/admin/interviews?scheduleAppId=${application.id}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Tạo lịch phỏng vấn</span>
            </button>
          )}
          {canSendOffer && application.currentStatus === 'INTERVIEW_PASSED' && (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                if (!application) return;
                const offerInfo = window.prompt('Nhập nội dung thư mời nhận việc (mức lương, ngày nhận việc):', 'Mời nhận việc theo thỏa thuận phỏng vấn.');
                if (offerInfo === null) return;
                setSubmitting(true);
                try {
                  const updated = await applicationApi.updateStatus(application.id, {
                    toStatus: 'OFFER',
                    note: offerInfo,
                  });
                  setApplication(updated);
                  await loadDetail();
                } catch (err: any) {
                  alert(err?.message || 'Không thể gửi Offer');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold"
            >
              <span>Gửi Offer</span>
            </button>
          )}
          {canHire && (application.currentStatus === 'INTERVIEW_PASSED' || application.currentStatus === 'OFFER') && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleHire}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tuyển dụng (Hired)</span>
            </button>
          )}
          {canDeleteApplication && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Profile Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-rose-500 text-white font-extrabold text-lg flex items-center justify-center shrink-0">
            {initials || 'UV'}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {application.candidate?.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {application.candidate?.email}
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {application.candidate?.phone || 'Chưa cập nhật'}
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Metadata Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Vị trí</span>
            <span className="font-bold text-slate-900">{application.job?.title}</span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Yêu cầu tuyển dụng</span>
            <Link
              to={`/admin/jobs/${application.job?.id}`}
              className="font-mono font-bold text-indigo-600 hover:underline"
            >
              {application.job?.requestCode || `RR-${application.job?.id}`}
            </Link>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Nguồn</span>
            <span className="font-bold text-slate-900">
              {application.source || 'Website công ty'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Kinh nghiệm</span>
            <span className="font-bold text-slate-900">
              {application.experienceYears || 'Chưa cập nhật'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Mức lương mong muốn</span>
            <span className="font-bold text-slate-900">
              {formatCurrency(application.expectedSalary)}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Ngày ứng tuyển</span>
            <span className="font-bold text-slate-900">{formatDate(application.createdAt)}</span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500">Người tạo</span>
            <span className="font-bold text-slate-900">
              {application.createdBy?.fullName || application.candidate?.fullName}
            </span>
          </div>
        </div>

        {/* CV File Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-indigo-50/50 border border-indigo-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-900 truncate">
                {application.resumeFilename || 'CV_UngVien.pdf'}
              </p>
              <p className="text-[11px] text-slate-500">Tài liệu hồ sơ đính kèm</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={resolveFileUrl(application.resumeUrl)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Xem</span>
            </a>
            <a
              href={resolveFileUrl(application.resumeUrl)}
              download={application.resumeFilename || 'cv.pdf'}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải xuống</span>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Tabs Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 border-b border-slate-200 flex items-center gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('GENERAL')}
            className={`py-3.5 border-b-2 transition-colors ${
              activeTab === 'GENERAL'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Thông tin chung
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('INTERVIEWS')}
            className={`py-3.5 border-b-2 transition-colors ${
              activeTab === 'INTERVIEWS'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Lịch sử phỏng vấn ({interviews.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EVALUATION')}
            className={`py-3.5 border-b-2 transition-colors ${
              activeTab === 'EVALUATION'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Đánh giá
          </button>
        </div>

        <div className="p-6 text-xs">
          {activeTab === 'GENERAL' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500">Trạng thái</span>
                  {getStatusChip(application.currentStatus)}
                </div>
                <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500">Địa điểm</span>
                  <span className="font-bold text-slate-900">
                    {application.job?.location || 'Hà Nội'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500">Người phụ trách</span>
                  <span className="font-bold text-slate-900">
                    {application.assignedLeader?.fullName || 'Chưa phân công'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500">Cập nhật lần cuối</span>
                  <span className="font-bold text-slate-900">
                    {formatDateTime(application.updatedAt)}
                  </span>
                </div>
              </div>

              {application.coverLetter && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-slate-500 font-semibold">Thư giới thiệu / Ghi chú</span>
                  <p className="text-slate-700 leading-relaxed italic">
                    "{application.coverLetter}"
                  </p>
                </div>
              )}

              {history.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h3 className="font-bold text-slate-800">Dòng thời gian trạng thái</h3>
                  <div className="space-y-2">
                    {history.map((h, i) => (
                      <div
                        key={h.id || i}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div>
                          <span className="font-bold text-indigo-700">{h.toStatus}</span>
                          {h.note && <p className="text-slate-600 mt-0.5">{h.note}</p>}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(h.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'INTERVIEWS' && (
            <div className="space-y-3">
              {interviews.length === 0 ? (
                <div className="py-8 text-center text-slate-400 space-y-2">
                  <p>Chưa có buổi phỏng vấn nào được tạo cho ứng viên này.</p>
                  {canScheduleInterview && application.currentStatus === 'PENDING_SCHEDULE' && (
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/interviews?scheduleAppId=${application.id}`)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Tạo lịch phỏng vấn ngay</span>
                    </button>
                  )}
                </div>
              ) : (
                interviews.map((inv) => (
                  <Link
                    key={inv.id}
                    to={`/admin/interviews/${inv.id}`}
                    className="p-4 rounded-xl border border-slate-200 hover:border-indigo-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10.5px]">
                          {inv.status}
                        </span>
                        <span className="text-slate-500 font-medium">
                          {inv.interviewType} • {inv.durationMinutes} phút
                        </span>
                      </div>
                      <p className="font-bold text-slate-900">
                        Thời gian: {formatDateTime(inv.scheduledAt)}
                      </p>
                      <p className="text-slate-600">
                        Người phỏng vấn:{' '}
                        <strong>{inv.interviewer?.fullName || inv.interviewerName}</strong>
                      </p>
                      {inv.locationOrLink && (
                        <p className="text-slate-500">Địa điểm / Link: {inv.locationOrLink}</p>
                      )}
                    </div>

                    {inv.evaluation && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-0.5">
                        <div className="font-bold">Kết quả: {inv.evaluation.result}</div>
                        <div className="text-[11px]">
                          Kỹ thuật: {inv.evaluation.technicalScore}/10 • Giao tiếp:{' '}
                          {inv.evaluation.communicationScore}/10
                        </div>
                      </div>
                    )}
                  </Link>
                ))
              )}
            </div>
          )}

          {activeTab === 'EVALUATION' && (
            <div className="space-y-5">
              {/* Leader Review Card */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <UserCheck className="w-4 h-4 text-amber-600" />
                  <span>Đánh giá CV từ Leader</span>
                </div>

                {application.assignedLeader ? (
                  <p className="text-slate-700">
                    Leader phụ trách: <strong>{application.assignedLeader.fullName}</strong>
                  </p>
                ) : (
                  <p className="text-slate-500 italic">Chưa chỉ định Leader đánh giá CV.</p>
                )}

                {application.leaderReviewNote && (
                  <div className="p-3 rounded-lg bg-white border border-amber-100 text-slate-800 italic">
                    "{application.leaderReviewNote}"
                  </div>
                )}

                {canLeaderReviewBase &&
                  (canReviewAny || application.assignedLeader?.id === currentUser?.id) &&
                  (application.currentStatus === 'SENT_TO_LEADER' ||
                  application.currentStatus === 'SCREENING') && (
                  <div className="space-y-2 pt-2 border-t border-amber-200/70">
                    <textarea
                      rows={2}
                      value={leaderNote}
                      onChange={(e) => setLeaderNote(e.target.value)}
                      placeholder="Nhập nhận xét chuyên môn của Leader..."
                      className="w-full p-2.5 bg-white border border-amber-300 rounded-xl focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleLeaderReview(false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>Không đạt</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleLeaderReview(true)}
                        className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Duyệt đạt CV</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Interview Evaluations */}
              <div className="space-y-2">
                <h3 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  <span>Phiếu chấm điểm phỏng vấn</span>
                </h3>
                {interviews.filter((i) => i.evaluation).length === 0 ? (
                  <p className="text-slate-400 italic">Chưa có phiếu chấm điểm phỏng vấn.</p>
                ) : (
                  interviews
                    .filter((i) => i.evaluation)
                    .map((i) => (
                      <div
                        key={i.id}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>
                            Người đánh giá: {i.interviewer?.fullName || i.interviewerName}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px]">
                            {i.evaluation!.result}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600">
                          <div>Chuyên môn: {i.evaluation!.technicalScore}/10</div>
                          <div>Giao tiếp: {i.evaluation!.communicationScore}/10</div>
                          <div>Giải quyết vấn đề: {i.evaluation!.problemSolvingScore}/10</div>
                          <div>Làm việc nhóm: {i.evaluation!.teamworkScore}/10</div>
                        </div>
                        {i.evaluation!.generalNotes && (
                          <p className="text-slate-700 italic">"{i.evaluation!.generalNotes}"</p>
                        )}
                      </div>
                    ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CandidateDetailPage;
