import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Calendar,
  FileText,
  ExternalLink,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  History,
  FileCheck,
  UserCheck,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Send,
} from 'lucide-react';
import { Application, ApplicationHistory, ApplicationStatus, Interview } from '@/types';
import { applicationApi } from '@/api/applicationApi';
import { Link, useNavigate } from 'react-router-dom';
import { getApplicationStatusMeta, resolveFileUrl } from '@/utils/applicationStatus';

interface ApplicationDetailDrawerProps {
  application: Application | null;
  scheduledInterview?: Interview;
  isOpen: boolean;
  canManageHr?: boolean;
  canAssignLeader?: boolean;
  canLeaderReview?: boolean;
  canScheduleInterview?: boolean;
  canEvaluateInterview?: boolean;
  canSendOffer?: boolean;
  canHire?: boolean;
  canReject?: boolean;
  onClose: () => void;
  onMoveCandidate: (app: Application, targetStatus: ApplicationStatus) => void;
  onAssignLeaderClick?: (app: Application) => void;
  onRejectClick: (app: Application) => void;
  onLeaderReview?: (appId: number, approved: boolean, note?: string) => Promise<void> | void;
  columns: { id: ApplicationStatus; title: string; color: string; badgeBg: string }[];
}

export const ApplicationDetailDrawer: React.FC<ApplicationDetailDrawerProps> = ({
  application,
  scheduledInterview,
  isOpen,
  canManageHr = false,
  canAssignLeader = false,
  canLeaderReview = false,
  canScheduleInterview = false,
  canEvaluateInterview = false,
  canSendOffer = false,
  canHire = false,
  canReject = false,
  onClose,
  onMoveCandidate,
  onAssignLeaderClick,
  onRejectClick,
  onLeaderReview,
  columns,
}) => {
  const navigate = useNavigate();
  const [history, setHistory] = useState<ApplicationHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'HISTORY'>('DETAILS');
  const [leaderNoteInput, setLeaderNoteInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (application && isOpen) {
      setLeaderNoteInput(application.leaderReviewNote || '');
      setLoadingHistory(true);
      applicationApi
        .getApplicationTracking(application.id)
        .then((res) => {
          setHistory(res || []);
        })
        .catch((err) => {
          console.warn('Could not load application history:', err);
          setHistory([]);
        })
        .finally(() => {
          setLoadingHistory(false);
        });
    }
  }, [application?.id, isOpen]);

  if (!isOpen || !application) return null;

  const isTerminal =
    application.currentStatus === 'REJECTED' ||
    application.currentStatus === 'WITHDRAWN' ||
    application.currentStatus === 'HIRED';

  const currentColumnIndex = columns.findIndex((col) => col.id === application.currentStatus);
  const prevColumn =
    !isTerminal && currentColumnIndex > 0 ? columns[currentColumnIndex - 1] : null;

  const formatCurrency = (amount?: number) => {
    if (!amount) return 'Thỏa thuận';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  const formatDate = (val?: string) => {
    if (!val) return 'Sẵn sàng ngay';
    if (val.includes('T')) return val.split('T')[0];
    return val.split(' ')[0];
  };

  const statusMeta = getApplicationStatusMeta(application.currentStatus);

  const handleLeaderReviewSubmit = async (approved: boolean) => {
    if (!onLeaderReview) return;
    setSubmittingReview(true);
    try {
      await onLeaderReview(application.id, approved, leaderNoteInput);
      onClose();
    } catch (err) {
      console.warn('Leader review error:', err);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-white shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-6 bg-slate-50 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <div className="flex items-center gap-2">
                <Link
                  to={`/admin/candidates/${application.id}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                  <span>Trang chi tiết</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  onClick={onClose}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
                  title="Đóng chi tiết"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-md shadow-indigo-200 shrink-0">
                {application.candidate?.fullName
                  ? application.candidate.fullName.charAt(0).toUpperCase()
                  : 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold text-slate-900 truncate">
                  {application.candidate?.fullName || 'Ứng viên'}
                </h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {application.candidate?.headline || application.candidate?.email}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs font-semibold text-slate-700">
                  <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-100">
                    {application.job?.title || 'Vị trí ứng tuyển'}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-500">
                    Phòng: {application.job?.department?.name || 'Chuyên môn'}
                  </span>
                </div>
              </div>
            </div>

            {/* Tab switchers */}
            <div className="flex rounded-xl bg-white p-1 border border-slate-200 text-xs font-bold">
              <button
                onClick={() => setActiveTab('DETAILS')}
                className={`flex-1 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                  activeTab === 'DETAILS'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Chi tiết hồ sơ & CV</span>
              </button>
              <button
                onClick={() => setActiveTab('HISTORY')}
                className={`flex-1 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                  activeTab === 'HISTORY'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Tiến trình tuyển dụng ({history.length})</span>
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {activeTab === 'DETAILS' ? (
              <>
                {/* Section 1: Assigned Leader & Review Panel */}
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-amber-600" />
                      <span>Thẩm định chuyên môn & Phân công Leader</span>
                    </h3>
                    {canManageHr && onAssignLeaderClick && application.currentStatus === 'APPLIED' && (
                      <button
                        onClick={() => onAssignLeaderClick(application)}
                        className="text-xs font-bold text-amber-700 hover:text-amber-900 hover:underline flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Chỉ định Leader</span>
                      </button>
                    )}
                  </div>

                  {application.assignedLeader ? (
                    <div className="p-3 bg-white rounded-xl border border-amber-200/80 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Leader phụ trách:</span>
                        <span className="font-bold text-slate-900 flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-amber-600" />
                          {application.assignedLeader.fullName} ({application.assignedLeader.email})
                        </span>
                      </div>
                      {application.leaderReviewNote && (
                        <div className="pt-2 border-t border-amber-100 text-xs">
                          <span className="text-slate-500 font-semibold">Nhận xét của Leader:</span>
                          <p className="mt-1 italic text-slate-800 bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                            "{application.leaderReviewNote}"
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-amber-200/80 flex items-center justify-between text-xs">
                      <span className="text-slate-500 italic">
                        Chưa chỉ định Leader chuyên môn thẩm định CV.
                      </span>
                      {canAssignLeader && onAssignLeaderClick && application.currentStatus === 'APPLIED' && (
                        <button
                          onClick={() => onAssignLeaderClick(application)}
                          className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition-colors text-[11px]"
                        >
                          Chỉ định ngay
                        </button>
                      )}
                    </div>
                  )}

                  {/* Interactive Leader Review Box */}
                  {canLeaderReview &&
                    (application.currentStatus === 'SENT_TO_LEADER' ||
                      application.currentStatus === 'SCREENING') && (
                      <div className="pt-2 border-t border-amber-200/80 space-y-2">
                        <p className="text-xs font-bold text-amber-950">
                          Đánh giá kết quả lọc hồ sơ CV (Dành cho Leader):
                        </p>
                        <textarea
                          rows={2}
                          value={leaderNoteInput}
                          onChange={(e) => setLeaderNoteInput(e.target.value)}
                          placeholder="Nhập nhận xét chuyên môn (kinh nghiệm, kỹ năng, kiến trúc hệ thống...)"
                          className="w-full text-xs p-2.5 bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={submittingReview}
                            onClick={() => handleLeaderReviewSubmit(false)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs transition-colors flex items-center gap-1"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            <span>Không Đạt (Từ chối)</span>
                          </button>
                          <button
                            type="button"
                            disabled={submittingReview}
                            onClick={() => handleLeaderReviewSubmit(true)}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors shadow-sm shadow-emerald-200 flex items-center gap-1"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>Duyệt Đạt (Chờ HR xếp lịch PV)</span>
                          </button>
                        </div>
                      </div>
                    )}
                </div>

                {/* Section 2: Contact information card */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Thông tin ứng viên & Kỳ vọng</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <span className="text-slate-400">Email:</span>
                      <a
                        href={`mailto:${application.candidate?.email}`}
                        className="block font-semibold text-indigo-600 hover:underline truncate"
                      >
                        {application.candidate?.email || 'N/A'}
                      </a>
                    </div>
                    <div className="space-y-1">
                      <span className="text-slate-400">Số điện thoại:</span>
                      <a
                        href={`tel:${application.candidate?.phone}`}
                        className="block font-semibold text-slate-800 hover:text-indigo-600"
                      >
                        {application.candidate?.phone || 'Chưa cập nhật'}
                      </a>
                    </div>
                    <div className="space-y-1">
                      <span className="text-slate-400">Mức lương kỳ vọng:</span>
                      <p className="font-bold text-slate-900">
                        {formatCurrency(application.expectedSalary)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-slate-400">Ngày có thể nhận việc:</span>
                      <p className="font-semibold text-slate-800">
                        {formatDate(application.availableDate)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 3: CV & Attachment */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-2xs">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-indigo-600" />
                    <span>Hồ sơ năng lực & File CV đính kèm</span>
                  </h3>

                  <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                        CV
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {application.resumeFilename || 'CV_UngVien_Official.pdf'}
                        </p>
                        <p className="text-[10px] text-slate-500">Tài liệu đã được xác thực an toàn</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={resolveFileUrl(application.resumeUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Xem CV</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Section 4: Cover letter */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Thư giới thiệu / Nguyện vọng ứng tuyển</span>
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed italic bg-white p-3 rounded-xl border border-slate-200/80">
                    "{application.coverLetter || 'Ứng viên chưa đính kèm thư giới thiệu.'}"
                  </p>
                </div>

                {/* Section 5: Rejection reason if rejected */}
                {application.rejectionReason && (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1 text-xs text-rose-800">
                    <p className="font-bold flex items-center gap-1.5 text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      Lý do từ chối hồ sơ:
                    </p>
                    <p className="pl-5 italic">{application.rejectionReason}</p>
                  </div>
                )}
              </>
            ) : (
              /* Timeline History */
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-600" />
                  <span>Tiến trình xử lý hồ sơ (Audit Log)</span>
                </h3>

                {loadingHistory ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-2 text-slate-400 text-xs">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                    <span>Đang tải dòng thời gian...</span>
                  </div>
                ) : history.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Chưa ghi nhận lịch sử chuyển trạng thái.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {history.map((h, idx) => (
                      <div key={h.id || idx} className="relative space-y-1">
                        <span className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-indigo-600 ring-4 ring-white" />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">
                            Chuyển sang: <span className="text-indigo-600">{h.toStatus}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDate(h.createdAt)}
                          </span>
                        </div>
                        {h.note && (
                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                            {h.note}
                          </p>
                        )}
                        {h.rejectionReason && (
                          <p className="text-xs text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-100 italic">
                            Lý do: {h.rejectionReason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky Bottom Actions */}
          <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
            {canManageHr && prevColumn ? (
              <button
                onClick={() => {
                  onMoveCandidate(application, prevColumn.id);
                  onClose();
                }}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1"
                title={`Lùi về: ${prevColumn.title}`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Vòng trước</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              {canReject && !isTerminal && (
                <button
                  onClick={() => {
                    onRejectClick(application);
                    onClose();
                  }}
                  className="px-4 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors"
                >
                  Từ chối hồ sơ
                </button>
              )}

              {application.currentStatus === 'HIRED' && (
                <Link
                  to="/admin/employees"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-200"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Xem Hồ Sơ Nhân Viên Mới</span>
                </Link>
              )}

              {canAssignLeader && application.currentStatus === 'APPLIED' && onAssignLeaderClick && (
                <button
                  onClick={() => {
                    onAssignLeaderClick(application);
                    onClose();
                  }}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Gửi Leader duyệt CV</span>
                </button>
              )}

              {canScheduleInterview && application.currentStatus === 'PENDING_SCHEDULE' && (
                <button
                  onClick={() => {
                    onClose();
                    navigate(`/admin/interviews?scheduleAppId=${application.id}`);
                  }}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Lập lịch phỏng vấn</span>
                </button>
              )}

              {canEvaluateInterview &&
                (application.currentStatus === 'INTERVIEW_SCHEDULED' ||
                  application.currentStatus === 'INTERVIEW') && (
                <button
                  onClick={() => {
                    onClose();
                    if (scheduledInterview) {
                      navigate(`/admin/interviews/${scheduledInterview.id}`);
                    } else {
                      navigate(
                        `/admin/interviews?search=${encodeURIComponent(
                          application.candidate?.fullName || ''
                        )}`
                      );
                    }
                  }}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Chấm điểm phỏng vấn</span>
                </button>
              )}

              {canSendOffer && application.currentStatus === 'INTERVIEW_PASSED' && (
                <button
                  onClick={() => {
                    onMoveCandidate(application, 'OFFER');
                    onClose();
                  }}
                  className="px-5 py-2 bg-fuchsia-600 hover:bg-fuchsia-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi Offer</span>
                </button>
              )}

              {canHire && application.currentStatus === 'OFFER' && (
                <button
                  onClick={() => {
                    onMoveCandidate(application, 'HIRED');
                    onClose();
                  }}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-200"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tuyển dụng & Tạo Nhân sự</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplicationDetailDrawer;
