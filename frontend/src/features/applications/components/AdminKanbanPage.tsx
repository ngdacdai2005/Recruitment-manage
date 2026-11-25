import React, { useState, useEffect } from 'react';
import { 
  Kanban, 
  ChevronRight, 
  ChevronLeft, 
  AlertCircle, 
  CheckCircle, 
  X, 
  Filter, 
  User, 
  DollarSign, 
  Calendar, 
  FileText, 
  XCircle, 
  Award, 
  HelpCircle,
  Eye,
  UserCheck,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Check,
  Send
} from 'lucide-react';
import { Application, ApplicationStatus, Job } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { applicationApi, Reviewer } from '@/api/applicationApi';
import { Link, useNavigate } from 'react-router-dom';

const formatDate = (val: any): string => {
  if (!val) return 'Gần đây';
  if (typeof val === 'string') {
    return val.includes('T') ? val.split('T')[0] : val.split(' ')[0];
  }
  if (Array.isArray(val) && val.length >= 3) {
    return `${val[0]}-${String(val[1]).padStart(2, '0')}-${String(val[2]).padStart(2, '0')}`;
  }
  return 'Gần đây';
};

interface AdminKanbanPageProps {
  applications: Application[];
  jobs?: Job[];
  onUpdateStatus: (appId: number, toStatus: ApplicationStatus, reason?: string, note?: string) => Promise<void> | void;
  onAssignLeader?: (appId: number, leaderId: number, note?: string) => Promise<void> | void;
  onLeaderReview?: (appId: number, approved: boolean, note?: string) => Promise<void> | void;
}

export const AdminKanbanPage: React.FC<AdminKanbanPageProps> = ({
  applications,
  jobs = [],
  onUpdateStatus,
  onAssignLeader,
  onLeaderReview
}) => {
  const { currentUser, currentRole } = useAuth();
  const navigate = useNavigate();
  const [selectedJobId, setSelectedJobId] = useState<number | 'ALL'>('ALL');
  const [selectedLeaderFilter, setSelectedLeaderFilter] = useState<string>('ALL');
  
  // Rejection modal state
  const [rejectingApp, setRejectingApp] = useState<Application | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  
  // Assign Leader modal state
  const [assigningApp, setAssigningApp] = useState<Application | null>(null);
  const [selectedLeaderId, setSelectedLeaderId] = useState<number | null>(null);
  const [assignNote, setAssignNote] = useState('');
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [loadingReviewers, setLoadingReviewers] = useState(false);

  // Hire Confirmation modal state
  const [hiringApp, setHiringApp] = useState<Application | null>(null);
  const [hiredSuccessToast, setHiredSuccessToast] = useState<{ candidateName: string } | null>(null);

  // Send Offer modal state
  const [offeringApp, setOfferingApp] = useState<Application | null>(null);
  const [offerSalary, setOfferSalary] = useState('');
  const [offerStartDate, setOfferStartDate] = useState('');
  const [offerNote, setOfferNote] = useState('');

  const [businessError, setBusinessError] = useState<string | null>(null);

  // Load Reviewers / Leaders for assignment
  useEffect(() => {
    setLoadingReviewers(true);
    applicationApi.getReviewers()
      .then(res => {
        setReviewers(res || []);
        if (res && res.length > 0) {
          setSelectedLeaderId(res[0].id);
        }
      })
      .catch(err => {
        console.warn('Could not load reviewers:', err);
        // Fallback default leader
        setReviewers([
          { id: 3, fullName: 'Phạm Công Nghệ (Tech Leader)', email: 'leader@recruitment.com' }
        ]);
        setSelectedLeaderId(3);
      })
      .finally(() => {
        setLoadingReviewers(false);
      });
  }, []);

  // Official Kanban columns representing the complete ATS lifecycle
  const columns: { id: ApplicationStatus; title: string; color: string; badgeBg: string; description: string }[] = [
    { id: 'APPLIED', title: '1. Đã ứng tuyển', color: 'border-slate-300', badgeBg: 'bg-slate-100 text-slate-700', description: 'Ứng viên nộp hồ sơ, HR duyệt sơ bộ' },
    { id: 'SENT_TO_LEADER', title: '2. Leader đánh giá CV', color: 'border-amber-300', badgeBg: 'bg-amber-50 text-amber-700', description: 'Leader chuyên môn xem xét & duyệt CV' },
    { id: 'PENDING_SCHEDULE', title: '3. Chờ lập lịch PV', color: 'border-blue-300', badgeBg: 'bg-blue-50 text-blue-700', description: 'CV đạt, chờ HR xếp lịch phỏng vấn' },
    { id: 'INTERVIEW_SCHEDULED', title: '4. Chờ phỏng vấn', color: 'border-indigo-300', badgeBg: 'bg-indigo-50 text-indigo-700', description: 'Đã lên lịch, chờ tới ngày phỏng vấn' },
    { id: 'INTERVIEW_PASSED', title: '5. Đạt phỏng vấn', color: 'border-violet-300', badgeBg: 'bg-violet-50 text-violet-700', description: 'Đạt phỏng vấn, chuẩn bị gửi Offer' },
    { id: 'OFFER', title: '6. Đã gửi Offer', color: 'border-fuchsia-300', badgeBg: 'bg-fuchsia-50 text-fuchsia-700', description: 'Đã gửi thư mời nhận việc, chờ ứng viên xác nhận' },
    { id: 'HIRED', title: '7. Tuyển dụng thành công', color: 'border-emerald-400', badgeBg: 'bg-emerald-50 text-emerald-700', description: 'Đã nhận việc & Tự động tạo Hồ sơ nhân sự' },
    { id: 'REJECTED', title: '8. Từ chối / Rút đơn', color: 'border-rose-300', badgeBg: 'bg-rose-50 text-rose-700', description: 'Chưa phù hợp hoặc ứng viên rút hồ sơ' },
  ];

  const filteredApps = applications.filter(app => {
    if (selectedJobId !== 'ALL' && app.job?.id !== selectedJobId) return false;
    if (selectedLeaderFilter === 'MY' && currentUser) {
      return app.assignedLeader?.id === currentUser.id || app.assignedLeader?.email === currentUser.email;
    }
    return true;
  });

  // Business Rules validation
  const handleMoveCandidate = async (app: Application, targetStatus: ApplicationStatus) => {
    setBusinessError(null);

    // Rule: Terminal status cannot be moved
    if (app.currentStatus === 'REJECTED' || app.currentStatus === 'WITHDRAWN') {
      setBusinessError(`Không thể chuyển đổi trạng thái hồ sơ đã kết thúc (${app.currentStatus}).`);
      return;
    }

    // Rule: REJECTED requires reason
    if (targetStatus === 'REJECTED') {
      setRejectingApp(app);
      setRejectionReason('');
      return;
    }

    // Rule: When moving from APPLIED to SENT_TO_LEADER, prompt for Leader assignment
    if (app.currentStatus === 'APPLIED' && targetStatus === 'SENT_TO_LEADER') {
      setAssigningApp(app);
      setAssignNote('');
      return;
    }

    // Rule: When moving from INTERVIEW_PASSED to OFFER, open Send Offer modal
    if (targetStatus === 'OFFER') {
      setOfferingApp(app);
      setOfferSalary(app.expectedSalary ? String(app.expectedSalary) : '');
      setOfferStartDate(app.availableDate || '');
      setOfferNote('');
      return;
    }

    // Rule: Cannot jump to HIRED without INTERVIEW_PASSED or OFFER
    if (targetStatus === 'HIRED' && app.currentStatus !== 'INTERVIEW_PASSED' && app.currentStatus !== 'OFFER') {
      setBusinessError('Quy tắc nghiệp vụ: Ứng viên bắt buộc phải trải qua giai đoạn Đạt phỏng vấn (INTERVIEW_PASSED) hoặc Offer trước khi chuyển sang Tuyển thành công (HIRED).');
      return;
    }

    // If moving to HIRED, show confirmation modal highlighting auto Employee creation
    if (targetStatus === 'HIRED') {
      setHiringApp(app);
      return;
    }

    try {
      await onUpdateStatus(app.id, targetStatus);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể chuyển trạng thái hồ sơ.');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp) return;

    if (!rejectionReason.trim()) {
      alert('Vui lòng nhập lý do từ chối hồ sơ ứng viên theo quy định.');
      return;
    }

    try {
      await onUpdateStatus(rejectingApp.id, 'REJECTED', rejectionReason);
      setRejectingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể từ chối hồ sơ.');
    }
  };

  const handleConfirmAssignLeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningApp || !selectedLeaderId) return;

    try {
      if (onAssignLeader) {
        await onAssignLeader(assigningApp.id, selectedLeaderId, assignNote);
      } else {
        await onUpdateStatus(assigningApp.id, 'SENT_TO_LEADER', undefined, assignNote);
      }
      setAssigningApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể chỉ định Leader.');
    }
  };

  const handleConfirmOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offeringApp) return;
    const summary = [
      offerSalary ? `Mức lương đề xuất: ${Number(offerSalary).toLocaleString('vi-VN')} VNĐ` : '',
      offerStartDate ? `Ngày dự kiến nhận việc: ${offerStartDate}` : '',
      offerNote.trim(),
    ]
      .filter(Boolean)
      .join(' • ');

    try {
      await onUpdateStatus(
        offeringApp.id,
        'OFFER',
        undefined,
        summary || 'Đã gửi thư đề nghị nhận việc (Offer Letter).'
      );
      setOfferingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể gửi Offer.');
    }
  };

  const handleConfirmHire = async () => {
    if (!hiringApp) return;
    const candidateName = hiringApp.candidate?.fullName || 'Ứng viên';
    try {
      await onUpdateStatus(hiringApp.id, 'HIRED', undefined, 'Ứng viên nhận việc ngày đầu tiên. Tự động khởi tạo hồ sơ nhân sự.');
      setHiringApp(null);
      setHiredSuccessToast({ candidateName });
      setTimeout(() => {
        setHiredSuccessToast(null);
      }, 8000);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể hoàn tất tuyển dụng.');
    }
  };

  return (
    <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Kanban className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg text-slate-900 leading-tight flex items-center gap-2">
              <span>Quy Trình Tuyển Dụng (Kanban Pipeline ATS)</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase">
                Enterprise ATS & HRM
              </span>
            </h1>
            <p className="text-xs text-slate-500">Phân luồng thẩm định: HR Sơ lọc ➔ Leader duyệt CV ➔ Lập lịch PV ➔ Tuyển dụng & Tự động tạo Hồ sơ nhân sự</p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Filter by Job Post */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Vị trí:</span>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 font-medium focus:outline-none"
            >
              <option value="ALL">Tất cả vị trí ({applications.length} hồ sơ)</option>
              {(jobs.length > 0 ? jobs : Array.from(new Map(applications.filter(a => a?.job?.id).map(a => [a.job.id, a.job])).values())).map(j => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </select>
          </div>

          {/* Leader Quick Filter */}
          {(currentRole === 'ROLE_LEADER' || currentRole === 'ROLE_ADMIN') && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Phân công:</span>
              <select
                value={selectedLeaderFilter}
                onChange={(e) => setSelectedLeaderFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 font-medium focus:outline-none"
              >
                <option value="ALL">Tất cả hồ sơ</option>
                <option value="MY">Chỉ hồ sơ tôi thẩm định</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Success Celebration Toast when Hired */}
      {hiredSuccessToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 flex items-center justify-between shadow-md animate-in slide-in-from-top">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-sm text-emerald-900">
                🎉 Tuyển dụng thành công ứng viên {hiredSuccessToast.candidateName}!
              </p>
              <p className="text-xs text-emerald-700">
                Hệ thống đã <strong>tự động tạo mới 1 Hồ sơ nhân sự</strong> tương ứng trong danh sách nhân viên công ty.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/employees"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
            >
              Xem Hồ Sơ Nhân Sự
            </Link>
            <button onClick={() => setHiredSuccessToast(null)} className="text-emerald-600 hover:text-emerald-800 p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Business Error Banner */}
      {businessError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{businessError}</span>
          </div>
          <button onClick={() => setBusinessError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Kanban Board Container */}
      <div className="flex gap-4 overflow-x-auto pb-8 items-start min-h-[700px]">
        {columns.map((col, colIdx) => {
          // Match current status or backward compatible statuses
          const appsInCol = filteredApps.filter(a => {
            if (col.id === 'SENT_TO_LEADER') {
              return a.currentStatus === 'SENT_TO_LEADER' || a.currentStatus === 'SCREENING' || a.currentStatus === 'ASSESSMENT';
            }
            if (col.id === 'INTERVIEW_SCHEDULED') {
              return a.currentStatus === 'INTERVIEW_SCHEDULED' || a.currentStatus === 'INTERVIEW';
            }
            if (col.id === 'REJECTED') {
              return a.currentStatus === 'REJECTED' || a.currentStatus === 'WITHDRAWN';
            }
            return a.currentStatus === col.id;
          });

          return (
            <div
              key={col.id}
              className={`w-72 shrink-0 bg-slate-100/70 rounded-2xl border ${col.color} p-3 flex flex-col max-h-[820px]`}
            >
              {/* Column Header */}
              <div className="px-2 py-2 mb-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-800">{col.title}</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}>
                    {appsInCol.length}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{col.description}</p>
              </div>

              {/* Cards List */}
              <div className="space-y-3 overflow-y-auto flex-1 pr-1">
                {appsInCol.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 font-medium">
                    Chưa có ứng viên
                  </div>
                ) : (
                  appsInCol.map(app => (
                    <div
                      key={app.id}
                      onClick={() => navigate(`/admin/candidates/${app.id}`)}
                      className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all space-y-3 cursor-pointer group"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="font-bold text-xs text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                            {app.candidate?.fullName || 'Ứng viên'}
                          </h4>
                          <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase font-semibold">
                            {app.job?.department?.code || 'IT'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{app.candidate?.headline || app.candidate?.email || ''}</p>
                      </div>

                      <div className="p-2 bg-slate-50 rounded-lg text-[11px] space-y-1 text-slate-600">
                        <div className="line-clamp-1 font-medium text-slate-800">{app.job?.title || 'Vị trí tuyển dụng'}</div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Lương: {(Number(app.expectedSalary) || 0) / 1000000}tr</span>
                          <span>{formatDate(app.createdAt)}</span>
                        </div>
                      </div>

                      {/* Assigned Leader Badge */}
                      {app.assignedLeader && (
                        <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-50/80 rounded-lg border border-amber-200/60 text-[10px] text-amber-900">
                          <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="font-semibold truncate">Leader: {app.assignedLeader.fullName}</span>
                        </div>
                      )}

                      {/* Rejection Reason display */}
                      {app.rejectionReason && (
                        <div className="p-2 bg-rose-50 rounded-lg text-[10px] text-rose-700 italic border border-rose-100 line-clamp-2">
                          Lý do: {app.rejectionReason}
                        </div>
                      )}

                      {/* Transition Action Buttons */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        {colIdx > 0 && col.id !== 'REJECTED' ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveCandidate(app, columns[colIdx - 1].id);
                            }}
                            className="p-1 hover:bg-slate-100 text-slate-500 rounded transition-colors"
                            title="Lùi lại vòng trước"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                        ) : <span />}

                        {col.id !== 'REJECTED' && col.id !== 'HIRED' && (
                          <div className="flex items-center gap-1">
                            {/* Fast-action button for APPLIED: Chỉ định Leader */}
                            {col.id === 'APPLIED' ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAssigningApp(app);
                                  setAssignNote('');
                                }}
                                className="px-2 py-0.5 text-[10px] font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 rounded transition-colors flex items-center gap-1"
                                title="Chỉ định Leader thẩm định CV"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>Gửi Leader</span>
                              </button>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveCandidate(app, 'REJECTED');
                                }}
                                className="px-2 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                title="Từ chối hồ sơ này"
                              >
                                Từ chối
                              </button>
                            )}

                            {/* Move forward button */}
                            {colIdx < columns.length - 2 && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveCandidate(app, columns[colIdx + 1].id);
                                }}
                                className={`px-2 py-0.5 text-[10px] font-bold text-white rounded transition-colors flex items-center gap-0.5 ${
                                  col.id === 'OFFER'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-xs'
                                    : col.id === 'INTERVIEW_PASSED'
                                    ? 'bg-fuchsia-600 hover:bg-fuchsia-700 shadow-xs'
                                    : 'bg-indigo-600 hover:bg-indigo-700'
                                }`}
                                title="Chuyển sang vòng tiếp theo"
                              >
                                <span>
                                  {col.id === 'OFFER'
                                    ? 'Tuyển dụng'
                                    : col.id === 'INTERVIEW_PASSED'
                                    ? 'Gửi Offer'
                                    : 'Tiếp'}
                                </span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal 1: Assign Leader Modal */}
      {assigningApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-amber-600 font-bold text-sm">
                <UserCheck className="w-5 h-5" />
                <span>Chỉ định Leader thẩm định chuyên môn CV</span>
              </div>
              <button onClick={() => setAssigningApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn đang chuyển hồ sơ của <strong className="text-slate-900">{assigningApp?.candidate?.fullName}</strong> sang vòng <strong>Leader đánh giá CV</strong>. Vui lòng chọn Trưởng bộ phận chuyên môn phụ trách.
            </p>

            <form onSubmit={handleConfirmAssignLeader} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Chọn Leader thẩm định *</label>
                <select
                  required
                  value={selectedLeaderId || ''}
                  onChange={(e) => setSelectedLeaderId(Number(e.target.value))}
                  className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
                >
                  {reviewers.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} ({r.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Ghi chú cho Leader (Tùy chọn)</label>
                <textarea
                  rows={2}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Ví dụ: Ứng viên có kinh nghiệm Spring Boot 3 năm, nhờ anh xem xét dự án thanh toán..."
                  className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssigningApp(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md shadow-amber-200 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi cho Leader</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Reject Candidate Modal (Requires Reason) */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
                <XCircle className="w-5 h-5" />
                <span>Từ chối hồ sơ ứng viên</span>
              </div>
              <button onClick={() => setRejectingApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Bạn đang chuyển ứng viên <strong className="text-slate-900">{rejectingApp?.candidate?.fullName || 'Ứng viên'}</strong> sang trạng thái <strong>REJECTED</strong>. Bắt buộc phải ghi nhận lý do từ chối để phục vụ báo cáo tuyển dụng.
            </p>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Lý do từ chối hồ sơ *</label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ví dụ: Chưa đáp ứng số năm kinh nghiệm; kỹ năng chuyên môn chưa phù hợp..."
                  className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-200"
                >
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Send Offer Modal */}
      {offeringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-fuchsia-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-fuchsia-700 font-bold text-sm">
                <Sparkles className="w-5 h-5" />
                <span>Gửi Thư Mời Nhận Việc (Offer)</span>
              </div>
              <button onClick={() => setOfferingApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Gửi Offer tới ứng viên <strong className="text-slate-900">{offeringApp.candidate?.fullName}</strong> cho vị trí{' '}
              <strong>{offeringApp.job?.title}</strong>.
            </p>
            <form onSubmit={handleConfirmOffer} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Mức lương đề xuất (VNĐ/tháng)</label>
                <input
                  type="number"
                  value={offerSalary}
                  onChange={(e) => setOfferSalary(e.target.value)}
                  placeholder="25000000"
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-fuchsia-500"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Ngày dự kiến nhận việc</label>
                <input
                  type="date"
                  value={offerStartDate}
                  onChange={(e) => setOfferStartDate(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-fuchsia-500"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Nội dung / Ghi chú Offer</label>
                <textarea
                  rows={2}
                  value={offerNote}
                  onChange={(e) => setOfferNote(e.target.value)}
                  placeholder="Thông tin phúc lợi, thời gian thử việc, hướng dẫn xác nhận..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-fuchsia-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOfferingApp(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-fuchsia-600 hover:bg-fuchsia-700 rounded-xl"
                >
                  Xác nhận gửi Offer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Confirm Hire & Auto Create Employee Modal */}
      {hiringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-emerald-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-base">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <span>Xác nhận tuyển dụng & Khởi tạo Nhân sự</span>
              </div>
              <button onClick={() => setHiringApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                Bạn đang chuyển ứng viên <strong className="text-slate-900 text-sm">{hiringApp.candidate?.fullName}</strong> sang trạng thái <strong>HIRED (Đã tuyển dụng)</strong>.
              </p>
              
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Cơ chế tự động hóa phân hệ Quản lý nhân sự (HRM):
                </p>
                <ul className="list-disc pl-5 space-y-1 text-emerald-800">
                  <li>Tự động tạo mới 1 bản ghi <strong>Hồ sơ nhân viên</strong> trong danh sách nhân sự.</li>
                  <li>Tự sinh <strong>Mã nhân viên (EMP-xxx)</strong> duy nhất.</li>
                  <li>Tự động gắn vào Phòng ban: <strong>{hiringApp.job?.department?.name || 'Kỹ thuật'}</strong>.</li>
                  <li>Thiết lập loại hợp đồng thử việc (Probation Contract) 2 tháng.</li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHiringApp(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmHire}
                className="px-6 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-200 flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Xác nhận Onboarding & Tạo Nhân sự</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminKanbanPage;
