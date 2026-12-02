import React, { useState, useEffect, useMemo } from 'react';
import {
  Kanban,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  X,
  Calendar,
  XCircle,
  UserCheck,
  Sparkles,
  ShieldCheck,
  Check,
  Send,
  Search,
  EyeOff,
  Eye,
  FileCheck,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { Application, ApplicationStatus, Interview, Job } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { applicationApi, Reviewer } from '@/api/applicationApi';
import { Link, useNavigate } from 'react-router-dom';
import { ApplicationDetailDrawer } from './ApplicationDetailDrawer';
import { formatViDateTime } from '@/utils/applicationStatus';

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

const formatSalary = (salary?: number): string => {
  if (!salary || Number(salary) <= 0) return 'Thỏa thuận';
  return `${(Number(salary) / 1000000).toFixed(0)}tr`;
};

interface AdminKanbanPageProps {
  applications: Application[];
  jobs?: Job[];
  interviews?: Interview[];
  onUpdateStatus: (
    appId: number,
    toStatus: ApplicationStatus,
    reason?: string,
    note?: string
  ) => Promise<Application | void> | void;
  onAssignLeader?: (appId: number, leaderId: number, note?: string) => Promise<void> | void;
  onLeaderReview?: (appId: number, approved: boolean, note?: string) => Promise<void> | void;
}

export const AdminKanbanPage: React.FC<AdminKanbanPageProps> = ({
  applications,
  jobs = [],
  interviews = [],
  onUpdateStatus,
  onAssignLeader,
  onLeaderReview,
}) => {
  const { currentUser, hasAnyPermission, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<number | 'ALL'>('ALL');
  const [selectedLeaderFilter, setSelectedLeaderFilter] = useState<string>('ALL');
  const [showTerminalCol, setShowTerminalCol] = useState<boolean>(true);

  // Quick Detail Drawer
  const [drawerApp, setDrawerApp] = useState<Application | null>(null);

  // Drag & Drop state
  const [draggingApp, setDraggingApp] = useState<Application | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ApplicationStatus | null>(null);

  // Rejection modal state
  const [rejectingApp, setRejectingApp] = useState<Application | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Assign Leader modal state
  const [assigningApp, setAssigningApp] = useState<Application | null>(null);
  const [selectedLeaderId, setSelectedLeaderId] = useState<number | null>(null);
  const [assignNote, setAssignNote] = useState('');
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);

  // Leader CV Review modal state
  const [reviewingApp, setReviewingApp] = useState<Application | null>(null);
  const [leaderReviewNote, setLeaderReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Hire Confirmation modal state
  const [hiringApp, setHiringApp] = useState<Application | null>(null);
  const [hiredSuccessToast, setHiredSuccessToast] = useState<{ candidateName: string; jobClosed?: boolean; jobTitle?: string } | null>(null);

  // Send Offer modal state
  const [offeringApp, setOfferingApp] = useState<Application | null>(null);
  const [offerSalary, setOfferSalary] = useState('');
  const [offerStartDate, setOfferStartDate] = useState('');
  const [offerNote, setOfferNote] = useState('');

  const [businessError, setBusinessError] = useState<string | null>(null);

  const canManageHr = hasPermission('application:update_status');
  const canAssignLeader = hasPermission('application:assign_leader');
  const canLeaderReview = hasAnyPermission(['application:leader_review', 'application:leader_review:any']);
  const canReviewAny = hasPermission('application:leader_review:any');
  const canScheduleInterview = hasPermission('interview:create');
  const canEvaluateInterview = hasAnyPermission(['interview:evaluate', 'interview:evaluate:any']);
  const canEvaluateAny = hasPermission('interview:evaluate:any');
  const canSendOffer = hasPermission('application:send_offer');
  const canHire = hasPermission('application:hire');
  const canReject = hasPermission('application:reject');

  const canReviewApp = (app: Application) =>
    canLeaderReview && (canReviewAny || app.assignedLeader?.id === currentUser?.id);

  const canEvaluateAppInterview = (inv?: Interview) =>
    canEvaluateInterview && (canEvaluateAny || !inv?.interviewer?.id || inv.interviewer.id === currentUser?.id);

  // Map applicationId -> latest active or most recent interview
  const interviewByAppId = useMemo(() => {
    const map = new Map<number, Interview>();
    for (const inv of interviews) {
      const appId = inv.application?.id ?? inv.applicationId;
      if (!appId) continue;
      const existing = map.get(appId);
      if (
        !existing ||
        ((inv.status === 'SCHEDULED' || inv.status === 'RESCHEDULED') &&
          existing.status !== 'SCHEDULED' &&
          existing.status !== 'RESCHEDULED')
      ) {
        map.set(appId, inv);
      }
    }
    return map;
  }, [interviews]);

  // Load Reviewers / Leaders for assignment
  useEffect(() => {
    applicationApi
      .getReviewers()
      .then((res) => {
        setReviewers(res || []);
        if (res && res.length > 0) {
          setSelectedLeaderId(res[0].id);
        }
      })
      .catch(() => {
        setReviewers([
          { id: 3, fullName: 'Phạm Công Nghệ (Tech Leader)', email: 'leader@recruitment.com' },
        ]);
        setSelectedLeaderId(3);
      });
  }, []);

  const allColumns: {
    id: ApplicationStatus;
    title: string;
    color: string;
    badgeBg: string;
    description: string;
  }[] = [
    {
      id: 'APPLIED',
      title: '1. Đã ứng tuyển',
      color: 'border-slate-300',
      badgeBg: 'bg-slate-100 text-slate-700',
      description: 'Ứng viên mới nộp, chờ HR gửi Leader',
    },
    {
      id: 'SENT_TO_LEADER',
      title: '2. Leader đánh giá CV',
      color: 'border-amber-300',
      badgeBg: 'bg-amber-50 text-amber-700',
      description: 'Leader chuyên môn duyệt CV đạt / chưa đạt',
    },
    {
      id: 'PENDING_SCHEDULE',
      title: '3. Chờ lập lịch PV',
      color: 'border-blue-300',
      badgeBg: 'bg-blue-50 text-blue-700',
      description: 'CV đạt, HR sắp xếp lịch phỏng vấn',
    },
    {
      id: 'INTERVIEW_SCHEDULED',
      title: '4. Chờ phỏng vấn',
      color: 'border-indigo-300',
      badgeBg: 'bg-indigo-50 text-indigo-700',
      description: 'Đã có lịch, chờ phỏng vấn & chấm điểm',
    },
    {
      id: 'INTERVIEW_PASSED',
      title: '5. Đạt phỏng vấn',
      color: 'border-violet-300',
      badgeBg: 'bg-violet-50 text-violet-700',
      description: 'Đạt phỏng vấn, chuẩn bị gửi Offer',
    },
    {
      id: 'OFFER',
      title: '6. Đã gửi Offer',
      color: 'border-fuchsia-300',
      badgeBg: 'bg-fuchsia-50 text-fuchsia-700',
      description: 'Chờ ứng viên phản hồi hoặc chốt nhận việc',
    },
    {
      id: 'HIRED',
      title: '7. Tuyển dụng thành công',
      color: 'border-emerald-400',
      badgeBg: 'bg-emerald-50 text-emerald-700',
      description: 'Đã nhận việc & Tự động tạo Hồ sơ nhân sự',
    },
    {
      id: 'REJECTED',
      title: '8. Từ chối / Rút đơn',
      color: 'border-rose-300',
      badgeBg: 'bg-rose-50 text-rose-700',
      description: 'Chưa phù hợp hoặc ứng viên rút hồ sơ',
    },
  ];

  const visibleColumns = showTerminalCol
    ? allColumns
    : allColumns.filter((c) => c.id !== 'REJECTED');

  const filteredApps = useMemo(() => {
    return applications.filter((app) => {
      if (selectedJobId !== 'ALL' && app.job?.id !== selectedJobId) return false;
      if (selectedLeaderFilter === 'MY' && currentUser) {
        const matchLeader =
          app.assignedLeader?.id === currentUser.id ||
          app.assignedLeader?.email === currentUser.email;
        if (!matchLeader) return false;
      }
      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const matchName = (app.candidate?.fullName || '').toLowerCase().includes(kw);
        const matchEmail = (app.candidate?.email || '').toLowerCase().includes(kw);
        const matchJob = (app.job?.title || '').toLowerCase().includes(kw);
        const matchCode = (app.job?.requestCode || '').toLowerCase().includes(kw);
        if (!matchName && !matchEmail && !matchJob && !matchCode) return false;
      }
      return true;
    });
  }, [applications, selectedJobId, selectedLeaderFilter, searchKeyword, currentUser]);

  // Keep Drawer in sync if app updates
  const activeDrawerApp = useMemo(() => {
    if (!drawerApp) return null;
    return applications.find((a) => a.id === drawerApp.id) || drawerApp;
  }, [applications, drawerApp]);

  const handleMoveCandidate = async (app: Application, targetStatus: ApplicationStatus) => {
    setBusinessError(null);

    if (
      app.currentStatus === 'REJECTED' ||
      app.currentStatus === 'WITHDRAWN' ||
      app.currentStatus === 'HIRED'
    ) {
      setBusinessError(
        `Không thể chuyển đổi trạng thái hồ sơ đã kết thúc (${app.currentStatus}).`
      );
      return;
    }

    if (targetStatus === app.currentStatus) return;

    if (!canManageHr) {
      // Leader chỉ có thể duyệt CV khi đang ở SENT_TO_LEADER
      if (
        canReviewApp(app) &&
        (app.currentStatus === 'SENT_TO_LEADER' || app.currentStatus === 'SCREENING') &&
        (targetStatus === 'PENDING_SCHEDULE' || targetStatus === 'REJECTED')
      ) {
        setReviewingApp(app);
        setLeaderReviewNote(app.leaderReviewNote || '');
        return;
      }
      if (targetStatus === 'REJECTED' && canReject) {
        setRejectingApp(app);
        setRejectionReason('');
        return;
      }
      if (targetStatus === 'OFFER' && canSendOffer) {
        setOfferingApp(app);
        setOfferSalary(app.expectedSalary ? String(app.expectedSalary) : '');
        setOfferStartDate(app.availableDate || '');
        setOfferNote('');
        return;
      }
      setBusinessError('Bạn không có quyền điều chuyển trực tiếp hồ sơ ở giai đoạn này.');
      return;
    }

    if (targetStatus === 'REJECTED') {
      if (!canReject) {
        setBusinessError('Bạn không có quyền từ chối hồ sơ (application:reject).');
        return;
      }
      setRejectingApp(app);
      setRejectionReason('');
      return;
    }

    if (app.currentStatus === 'APPLIED' && targetStatus === 'SENT_TO_LEADER') {
      if (!canAssignLeader) {
        setBusinessError('Bạn không có quyền gửi hồ sơ cho Leader (application:assign_leader).');
        return;
      }
      setAssigningApp(app);
      setAssignNote('');
      return;
    }

    if (
      (app.currentStatus === 'SENT_TO_LEADER' || app.currentStatus === 'SCREENING') &&
      targetStatus === 'PENDING_SCHEDULE'
    ) {
      if (!canReviewApp(app)) {
        setBusinessError('Chỉ Leader được phân công mới có quyền duyệt CV tại bước này.');
        return;
      }
      setReviewingApp(app);
      setLeaderReviewNote(app.leaderReviewNote || '');
      return;
    }

    if (targetStatus === 'INTERVIEW_SCHEDULED') {
      const existingInv = interviewByAppId.get(app.id);
      if (!existingInv) {
        if (!canScheduleInterview) {
          setBusinessError('Bạn không có quyền đặt lịch phỏng vấn (interview:create).');
          return;
        }
        navigate(`/admin/interviews?scheduleAppId=${app.id}`);
        return;
      }
    }

    if (targetStatus === 'INTERVIEW_PASSED') {
      const existingInv = interviewByAppId.get(app.id);
      if (existingInv && existingInv.status !== 'COMPLETED') {
        navigate(`/admin/interviews/${existingInv.id}`);
        return;
      }
    }

    if (targetStatus === 'OFFER') {
      if (!canSendOffer) {
        setBusinessError('Bạn không có quyền gửi Offer (application:send_offer).');
        return;
      }
      if (app.currentStatus !== 'INTERVIEW_PASSED') {
        setBusinessError(
          'Quy tắc nghiệp vụ: Ứng viên cần đạt phỏng vấn (Đạt phỏng vấn) trước khi gửi thư mời nhận việc (Offer).'
        );
        return;
      }
      setOfferingApp(app);
      setOfferSalary(app.expectedSalary ? String(app.expectedSalary) : '');
      setOfferStartDate(app.availableDate || '');
      setOfferNote('');
      return;
    }

    if (targetStatus === 'HIRED' && !canHire) {
      setBusinessError('Bạn không có quyền chốt tuyển dụng (application:hire).');
      return;
    }

    if (
      targetStatus === 'HIRED' &&
      app.currentStatus !== 'INTERVIEW_PASSED' &&
      app.currentStatus !== 'OFFER'
    ) {
      setBusinessError(
        'Quy tắc nghiệp vụ: Ứng viên bắt buộc phải trải qua giai đoạn Đạt phỏng vấn hoặc Offer trước khi Tuyển thành công.'
      );
      return;
    }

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
      await onUpdateStatus(rejectingApp.id, 'REJECTED', rejectionReason.trim());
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

  const handleConfirmLeaderReview = async (approved: boolean) => {
    if (!reviewingApp) return;
    setSubmittingReview(true);
    try {
      if (onLeaderReview) {
        await onLeaderReview(reviewingApp.id, approved, leaderReviewNote);
      } else {
        await onUpdateStatus(
          reviewingApp.id,
          approved ? 'PENDING_SCHEDULE' : 'REJECTED',
          !approved ? leaderReviewNote || 'CV chưa phù hợp' : undefined,
          leaderReviewNote
        );
      }
      setReviewingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể lưu kết quả đánh giá CV.');
    } finally {
      setSubmittingReview(false);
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
      const updated = await onUpdateStatus(
        hiringApp.id,
        'HIRED',
        undefined,
        'Ứng viên nhận việc ngày đầu tiên. Tự động khởi tạo hồ sơ nhân sự.'
      );
      setHiringApp(null);
      setHiredSuccessToast({
        candidateName,
        jobClosed: updated?.job?.status === 'CLOSED',
        jobTitle: updated?.job?.title || hiringApp.job?.title,
      });
      setTimeout(() => {
        setHiredSuccessToast(null);
      }, 8000);
    } catch (err: any) {
      setHiringApp(null);
      setBusinessError(err?.message || 'Không thể hoàn tất tuyển dụng.');
    }
  };

  const terminalCount = filteredApps.filter(
    (a) => a.currentStatus === 'REJECTED' || a.currentStatus === 'WITHDRAWN'
  ).length;

  return (
    <div className="max-w-[1750px] mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Top Filter Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Kanban className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-900 leading-tight flex flex-wrap items-center gap-2">
                <span>Quy Trình Tuyển Dụng (Kanban Pipeline ATS)</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase">
                  Kéo thả & Xem nhanh
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                HR Sơ lọc ➔ Leader duyệt CV ➔ Lập lịch PV ➔ Chấm điểm PV ➔ Gửi Offer ➔ Tuyển dụng & Tạo Nhân sự
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTerminalCol((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 self-start lg:self-auto"
          >
            {showTerminalCol ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {showTerminalCol ? 'Ẩn' : 'Hiện'} cột Từ chối / Rút đơn ({terminalCount})
            </span>
          </button>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Tìm nhanh theo tên, email, vị trí hoặc mã RR..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Filter by Job Post */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Vị trí:</span>
            <select
              value={selectedJobId}
              onChange={(e) =>
                setSelectedJobId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 font-medium focus:outline-none max-w-[260px]"
            >
              <option value="ALL">Tất cả vị trí ({applications.length} hồ sơ)</option>
              {(jobs.length > 0
                ? jobs
                : Array.from(
                    new Map(
                      applications.filter((a) => a?.job?.id).map((a) => [a.job.id, a.job])
                    ).values()
                  )
              ).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>

          {/* Leader Quick Filter */}
          {canLeaderReview && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Phân công:
              </span>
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-sm text-emerald-900">
                🎉 Tuyển dụng thành công ứng viên {hiredSuccessToast.candidateName}!
              </p>
              <p className="text-xs text-emerald-700">
                Hệ thống đã <strong>tự động tạo mới 1 Hồ sơ nhân sự</strong> tương ứng trong danh
                sách nhân viên công ty.
                {hiredSuccessToast.jobClosed && (
                  <>
                    {' '}Yêu cầu <strong>{hiredSuccessToast.jobTitle || 'tuyển dụng'}</strong> đã đủ chỉ tiêu và <strong>tự động đóng</strong>.
                  </>
                )}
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
            <button
              onClick={() => setHiredSuccessToast(null)}
              className="text-emerald-600 hover:text-emerald-800 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Business Error Banner */}
      {businessError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{businessError}</span>
          </div>
          <button
            onClick={() => setBusinessError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Kanban Board Container */}
      <div className="flex gap-3.5 overflow-x-auto pb-8 items-start min-h-[680px]">
        {visibleColumns.map((col, colIdx) => {
          const appsInCol = filteredApps.filter((a) => {
            if (col.id === 'SENT_TO_LEADER') {
              return (
                a.currentStatus === 'SENT_TO_LEADER' ||
                a.currentStatus === 'SCREENING' ||
                a.currentStatus === 'ASSESSMENT'
              );
            }
            if (col.id === 'INTERVIEW_SCHEDULED') {
              return a.currentStatus === 'INTERVIEW_SCHEDULED' || a.currentStatus === 'INTERVIEW';
            }
            if (col.id === 'REJECTED') {
              return a.currentStatus === 'REJECTED' || a.currentStatus === 'WITHDRAWN';
            }
            return a.currentStatus === col.id;
          });

          const isDropTarget = dragOverCol === col.id && draggingApp?.currentStatus !== col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                if (!draggingApp) return;
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.id) setDragOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                if (draggingApp) {
                  handleMoveCandidate(draggingApp, col.id);
                  setDraggingApp(null);
                }
              }}
              className={`w-[272px] shrink-0 bg-slate-100/80 rounded-2xl border p-3 flex flex-col max-h-[820px] transition-all ${
                isDropTarget ? 'border-indigo-500 ring-2 ring-indigo-200 bg-indigo-50/40' : col.color
              }`}
            >
              {/* Column Header */}
              <div className="px-2 py-2 mb-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-xs text-slate-800">{col.title}</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}>
                    {appsInCol.length}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{col.description}</p>
              </div>

              {/* Cards List */}
              <div className="space-y-2.5 overflow-y-auto flex-1 pr-0.5">
                {appsInCol.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 font-medium">
                    Chưa có ứng viên
                  </div>
                ) : (
                  appsInCol.map((app) => {
                    const scheduledInv = interviewByAppId.get(app.id);
                    const isTerminal =
                      app.currentStatus === 'HIRED' ||
                      app.currentStatus === 'REJECTED' ||
                      app.currentStatus === 'WITHDRAWN';
                    const isDraggable = !isTerminal && (canManageHr || (canLeaderReview && app.currentStatus === 'SENT_TO_LEADER'));

                    return (
                      <div
                        key={app.id}
                        draggable={isDraggable}
                        onDragStart={() => setDraggingApp(app)}
                        onDragEnd={() => {
                          setDraggingApp(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => setDrawerApp(app)}
                        className={`bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs hover:shadow-md hover:border-indigo-300 transition-all space-y-2.5 cursor-pointer group ${
                          draggingApp?.id === app.id ? 'opacity-50' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1.5">
                            <h4 className="font-bold text-xs text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                              {app.candidate?.fullName || 'Ứng viên'}
                            </h4>
                            <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase font-semibold shrink-0">
                              {app.job?.department?.code || 'IT'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {app.candidate?.headline || app.candidate?.email || ''}
                          </p>
                        </div>

                        <div className="p-2 bg-slate-50 rounded-lg text-[11px] space-y-1 text-slate-600">
                          <div className="line-clamp-1 font-medium text-slate-800">
                            {app.job?.title || 'Vị trí tuyển dụng'}
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>Lương: {formatSalary(app.expectedSalary)}</span>
                            <span>{formatDate(app.createdAt)}</span>
                          </div>
                        </div>

                        {/* Assigned Leader Badge */}
                        {app.assignedLeader && (
                          <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-50/80 rounded-lg border border-amber-200/60 text-[10px] text-amber-900">
                            <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span className="font-semibold truncate">
                              Leader: {app.assignedLeader.fullName}
                            </span>
                          </div>
                        )}

                        {/* Scheduled Interview Info on Col 4 */}
                        {col.id === 'INTERVIEW_SCHEDULED' && scheduledInv && (
                          <div className="flex items-center gap-1.5 px-2 py-1 bg-indigo-50/80 rounded-lg border border-indigo-200/60 text-[10px] text-indigo-900">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span className="font-semibold truncate">
                              {formatViDateTime(scheduledInv.scheduledAt)} •{' '}
                              {scheduledInv.interviewer?.fullName || scheduledInv.interviewerName}
                            </span>
                          </div>
                        )}

                        {/* Distinct badge for WITHDRAWN vs REJECTED */}
                        {col.id === 'REJECTED' && (
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                app.currentStatus === 'WITHDRAWN'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {app.currentStatus === 'WITHDRAWN'
                                ? 'Ứng viên tự rút đơn'
                                : 'Không đạt / Từ chối'}
                            </span>
                          </div>
                        )}

                        {app.rejectionReason && (
                          <div className="p-2 bg-rose-50 rounded-lg text-[10px] text-rose-700 italic border border-rose-100 line-clamp-2">
                            Lý do: {app.rejectionReason}
                          </div>
                        )}

                        {/* Column-aware Action Bar */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 text-[11px]">
                          {/* Backward button (disabled on first col, HIRED, REJECTED, WITHDRAWN) */}
                          {canManageHr && !isTerminal && colIdx > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveCandidate(app, allColumns[colIdx - 1].id);
                              }}
                              className="p-1 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors"
                              title={`Lùi về: ${allColumns[colIdx - 1].title}`}
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span />
                          )}

                          {/* HIRED badge action */}
                          {col.id === 'HIRED' && (
                            <Link
                              to="/admin/employees"
                              onClick={(e) => e.stopPropagation()}
                              className="px-2.5 py-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors"
                            >
                              Đã tạo nhân sự →
                            </Link>
                          )}

                          {!isTerminal && (
                            <div className="flex items-center gap-1.5 ml-auto">
                              {/* Reject button */}
                              {canReject && col.id !== 'APPLIED' && col.id !== 'SENT_TO_LEADER' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveCandidate(app, 'REJECTED');
                                  }}
                                  className="px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                  title="Từ chối hồ sơ này"
                                >
                                  Từ chối
                                </button>
                              )}

                              {/* Col 1: APPLIED -> Assign Leader */}
                              {col.id === 'APPLIED' && canAssignLeader && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAssigningApp(app);
                                    setAssignNote('');
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <UserCheck className="w-3 h-3" />
                                  <span>Gửi Leader</span>
                                </button>
                              )}

                              {/* Col 2: SENT_TO_LEADER -> Leader Review CV */}
                              {col.id === 'SENT_TO_LEADER' && canReviewApp(app) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReviewingApp(app);
                                    setLeaderReviewNote(app.leaderReviewNote || '');
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Duyệt CV</span>
                                </button>
                              )}

                              {/* Col 3: PENDING_SCHEDULE -> Schedule Interview */}
                              {col.id === 'PENDING_SCHEDULE' && canScheduleInterview && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/admin/interviews?scheduleAppId=${app.id}`);
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <Calendar className="w-3 h-3" />
                                  <span>Lập lịch PV</span>
                                </button>
                              )}

                              {/* Col 4: INTERVIEW_SCHEDULED -> Evaluate Interview */}
                              {col.id === 'INTERVIEW_SCHEDULED' && canEvaluateAppInterview(scheduledInv) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (scheduledInv) {
                                      navigate(`/admin/interviews/${scheduledInv.id}`);
                                    } else {
                                      navigate(
                                        `/admin/interviews?search=${encodeURIComponent(
                                          app.candidate?.fullName || ''
                                        )}`
                                      );
                                    }
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <FileCheck className="w-3 h-3" />
                                  <span>Chấm điểm PV</span>
                                </button>
                              )}

                              {/* Col 5: INTERVIEW_PASSED -> Send Offer */}
                              {col.id === 'INTERVIEW_PASSED' && canSendOffer && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveCandidate(app, 'OFFER');
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-white bg-fuchsia-600 hover:bg-fuchsia-700 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>Gửi Offer</span>
                                </button>
                              )}

                              {/* Col 6: OFFER -> Confirm Hire */}
                              {col.id === 'OFFER' && canHire && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveCandidate(app, 'HIRED');
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <span>Tuyển dụng</span>
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Detail Drawer */}
      <ApplicationDetailDrawer
        application={activeDrawerApp}
        scheduledInterview={activeDrawerApp ? interviewByAppId.get(activeDrawerApp.id) : undefined}
        isOpen={Boolean(activeDrawerApp)}
        canManageHr={canManageHr}
        canAssignLeader={canAssignLeader}
        canLeaderReview={Boolean(activeDrawerApp && canReviewApp(activeDrawerApp))}
        canScheduleInterview={canScheduleInterview}
        canEvaluateInterview={Boolean(
          activeDrawerApp && canEvaluateAppInterview(interviewByAppId.get(activeDrawerApp.id))
        )}
        canSendOffer={canSendOffer}
        canHire={canHire}
        canReject={canReject}
        onClose={() => setDrawerApp(null)}
        onMoveCandidate={handleMoveCandidate}
        onAssignLeaderClick={(app) => {
          setAssigningApp(app);
          setAssignNote('');
        }}
        onRejectClick={(app) => {
          setRejectingApp(app);
          setRejectionReason('');
        }}
        onLeaderReview={onLeaderReview}
        columns={allColumns}
      />

      {/* Modal 1: Assign Leader Modal */}
      {assigningApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-amber-600 font-bold text-sm">
                <UserCheck className="w-5 h-5" />
                <span>Chỉ định Leader thẩm định chuyên môn CV</span>
              </div>
              <button
                onClick={() => setAssigningApp(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Chuyển hồ sơ của <strong className="text-slate-900">{assigningApp.candidate?.fullName}</strong> sang vòng{' '}
              <strong>Leader đánh giá CV</strong>.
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
                  {reviewers.map((r) => (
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
                  placeholder="Ví dụ: Ứng viên có kinh nghiệm Spring Boot 3 năm, nhờ anh xem xét..."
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
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi cho Leader</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Leader CV Review Modal */}
      {reviewingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-amber-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">
                Leader đánh giá CV: {reviewingApp.candidate?.fullName}
              </h3>
              <button onClick={() => setReviewingApp(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Vị trí: <strong className="text-slate-800">{reviewingApp.job?.title}</strong>
            </p>
            <textarea
              rows={3}
              value={leaderReviewNote}
              onChange={(e) => setLeaderReviewNote(e.target.value)}
              placeholder="Nhận xét chuyên môn của Leader (lý do đạt hoặc không đạt)..."
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => handleConfirmLeaderReview(false)}
                className="inline-flex items-center gap-1 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Không đạt</span>
              </button>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => handleConfirmLeaderReview(true)}
                className="inline-flex items-center gap-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Duyệt đạt CV</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Reject Candidate Modal */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
                <XCircle className="w-5 h-5" />
                <span>Từ chối hồ sơ ứng viên</span>
              </div>
              <button
                onClick={() => setRejectingApp(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Bạn đang chuyển ứng viên{' '}
              <strong className="text-slate-900">{rejectingApp.candidate?.fullName || 'Ứng viên'}</strong>{' '}
              sang trạng thái <strong>REJECTED</strong>. Bắt buộc nhập lý do từ chối.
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
                  className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
                >
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Send Offer Modal */}
      {offeringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-fuchsia-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-fuchsia-700 font-bold text-sm">
                <Sparkles className="w-5 h-5" />
                <span>Gửi Thư Mời Nhận Việc (Offer)</span>
              </div>
              <button
                onClick={() => setOfferingApp(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Gửi Offer tới ứng viên{' '}
              <strong className="text-slate-900">{offeringApp.candidate?.fullName}</strong> cho vị trí{' '}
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

      {/* Modal 5: Confirm Hire & Auto Create Employee Modal */}
      {hiringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-emerald-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-base">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <span>Xác nhận tuyển dụng & Khởi tạo Nhân sự</span>
              </div>
              <button
                onClick={() => setHiringApp(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                Bạn đang chuyển ứng viên{' '}
                <strong className="text-slate-900 text-sm">{hiringApp.candidate?.fullName}</strong> sang
                trạng thái <strong>HIRED (Đã tuyển dụng)</strong>.
              </p>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Cơ chế tự động hóa phân hệ Quản lý nhân sự (HRM):
                </p>
                <ul className="list-disc pl-5 space-y-1 text-emerald-800">
                  <li>
                    Tự động tạo mới 1 bản ghi <strong>Hồ sơ nhân viên</strong> trong danh sách nhân sự.
                  </li>
                  <li>
                    Tự sinh <strong>Mã nhân viên (EMP-xxx)</strong> duy nhất.
                  </li>
                  <li>
                    Tự động gắn vào Phòng ban:{' '}
                    <strong>{hiringApp.job?.department?.name || 'Kỹ thuật'}</strong>.
                  </li>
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
