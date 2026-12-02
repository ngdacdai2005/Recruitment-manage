import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  X,
  Calendar,
  UserCheck,
  CheckCircle,
  Clock,
  AlertCircle,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  RotateCcw,
  Eye,
  Send,
  Plus,
  Trash2,
  Upload,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  User as UserIcon,
} from 'lucide-react';
import { Application, ApplicationStatus, Interview, Job } from '@/types';
import { applicationApi, fileApi, ManualApplicationRequest, Reviewer } from '@/api';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

interface AdminCandidatesPageProps {
  applications: Application[];
  jobs?: Job[];
  interviews?: Interview[];
  onUpdateStatus?: (appId: number, toStatus: ApplicationStatus, reason?: string, note?: string) => Promise<Application | void> | void;
  onAssignLeader?: (appId: number, leaderId: number, note?: string) => Promise<void> | void;
  onLeaderReview?: (appId: number, approved: boolean, note?: string) => Promise<void> | void;
  onManualCreate?: (payload: ManualApplicationRequest) => Promise<void>;
  onDeleteApplication?: (appId: number) => Promise<void>;
}

const formatDate = (val: any): string => {
  if (!val) return '-';
  const d = new Date(val);
  if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('vi-VN');
  if (typeof val === 'string') return val.split('T')[0];
  return '-';
};

const SOURCES = ['Website công ty', 'LinkedIn', 'TopCV', 'Giới thiệu nội bộ', 'Khác'];
const PAGE_SIZE = 10;

export const AdminCandidatesPage: React.FC<AdminCandidatesPageProps> = ({
  applications,
  jobs = [],
  interviews = [],
  onUpdateStatus,
  onAssignLeader,
  onLeaderReview,
  onManualCreate,
  onDeleteApplication,
}) => {
  const navigate = useNavigate();
  const { currentUser, hasPermission, hasAnyPermission } = useAuth();

  const canAssignLeader = hasPermission('application:assign_leader');
  const canCreateApplication = hasPermission('application:create');
  const canDeleteApplication = hasPermission('application:delete');
  const canScheduleInterview = hasPermission('interview:create');
  const canEvaluateInterview = hasAnyPermission(['interview:evaluate', 'interview:evaluate:any']);
  const canEvaluateAny = hasPermission('interview:evaluate:any');
  const canSendOffer = hasPermission('application:send_offer');
  const canHire = hasPermission('application:hire');
  const canLeaderReview = hasAnyPermission(['application:leader_review', 'application:leader_review:any']);
  const canReviewAny = hasPermission('application:leader_review:any');

  const canReviewApp = (app: Application) =>
    canLeaderReview && (canReviewAny || app.assignedLeader?.id === currentUser?.id);

  const canEvaluateAppInterview = (inv?: Interview) =>
    canEvaluateInterview && (canEvaluateAny || !inv?.interviewer?.id || inv.interviewer.id === currentUser?.id);

  // Filters & sorting
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');
  const [page, setPage] = useState(1);

  // Modals
  const [assigningApp, setAssigningApp] = useState<Application | null>(null);
  const [selectedLeaderId, setSelectedLeaderId] = useState<number | null>(null);
  const [leaderSearch, setLeaderSearch] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);

  const [reviewingApp, setReviewingApp] = useState<Application | null>(null);
  const [leaderReviewNote, setLeaderReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [evaluatingApp, setEvaluatingApp] = useState<Application | null>(null);
  const [evalResult, setEvalResult] = useState<'PASS' | 'FAIL'>('PASS');
  const [evalNote, setEvalNote] = useState('');

  const [rejectingApp, setRejectingApp] = useState<Application | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [hiringApp, setHiringApp] = useState<Application | null>(null);
  const [offeringApp, setOfferingApp] = useState<Application | null>(null);
  const [offerNote, setOfferNote] = useState('');
  const [hiredSuccessToast, setHiredSuccessToast] = useState<{ candidateName: string; jobClosed?: boolean; jobTitle?: string } | null>(null);
  const [businessError, setBusinessError] = useState<string | null>(null);

  // Manual Add Candidate modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addFullName, setAddFullName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addJobId, setAddJobId] = useState<number>(jobs[0]?.id || 0);
  const [addSource, setAddSource] = useState('Website công ty');
  const [addExp, setAddExp] = useState('');
  const [addSalary, setAddSalary] = useState('');
  const [addResumeUrl, setAddResumeUrl] = useState('');
  const [addResumeName, setAddResumeName] = useState('');
  const [addNote, setAddNote] = useState('');
  const [uploadingCv, setUploadingCv] = useState(false);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  useEffect(() => {
    if (jobs.length > 0 && !addJobId) {
      setAddJobId(jobs[0].id);
    }
  }, [jobs, addJobId]);

  useEffect(() => {
    applicationApi
      .getReviewers()
      .then((res) => {
        setReviewers(res || []);
        if (res && res.length > 0) setSelectedLeaderId(res[0].id);
      })
      .catch(() => {
        setReviewers([
          {
            id: 3,
            fullName: 'Phạm Công Nghệ (Tech Leader)',
            email: 'leader@recruitment.com',
            departmentName: 'Phòng Công Nghệ',
            positionName: 'Team Leader',
          },
        ]);
        setSelectedLeaderId(3);
      });
  }, []);

  // Map applicationId -> latest interview
  const interviewByAppId = useMemo(() => {
    const map = new Map<number, Interview>();
    for (const inv of interviews) {
      const appId = inv.application?.id ?? inv.applicationId;
      if (appId && !map.has(appId)) {
        map.set(appId, inv);
      }
    }
    return map;
  }, [interviews]);

  const columns: { id: ApplicationStatus; title: string; color: string; badgeBg: string }[] = [
    { id: 'APPLIED', title: '1. Chờ duyệt CV', color: 'border-slate-300', badgeBg: 'bg-slate-100 text-slate-700' },
    { id: 'SENT_TO_LEADER', title: '2. Leader đánh giá CV', color: 'border-amber-300', badgeBg: 'bg-amber-100 text-amber-800' },
    { id: 'PENDING_SCHEDULE', title: '3. Chờ lập lịch PV', color: 'border-blue-300', badgeBg: 'bg-blue-100 text-blue-800' },
    { id: 'INTERVIEW_SCHEDULED', title: '4. Chờ phỏng vấn', color: 'border-indigo-300', badgeBg: 'bg-indigo-100 text-indigo-800' },
    { id: 'INTERVIEW_PASSED', title: '5. Đạt PV / Chờ việc', color: 'border-purple-300', badgeBg: 'bg-purple-100 text-purple-800' },
    { id: 'HIRED', title: '6. Trúng tuyển', color: 'border-emerald-400', badgeBg: 'bg-emerald-100 text-emerald-800' },
    { id: 'REJECTED', title: '7. Từ chối', color: 'border-rose-300', badgeBg: 'bg-rose-100 text-rose-800' },
  ];

  // KPI Counts
  const kpis = useMemo(() => {
    const total = applications.length;
    const screening = applications.filter((a) => a.currentStatus === 'APPLIED').length;
    const leaderEval = applications.filter(
      (a) => a.currentStatus === 'SENT_TO_LEADER' || a.currentStatus === 'SCREENING'
    ).length;
    const waitInterview = applications.filter(
      (a) =>
        a.currentStatus === 'PENDING_SCHEDULE' ||
        a.currentStatus === 'INTERVIEW_SCHEDULED' ||
        a.currentStatus === 'INTERVIEW'
    ).length;
    const hired = applications.filter((a) => a.currentStatus === 'HIRED').length;
    return { total, screening, leaderEval, waitInterview, hired };
  }, [applications]);

  const filtered = useMemo(() => {
    const res = applications.filter((app) => {
      if (keyword.trim()) {
        const kw = keyword.toLowerCase();
        const matchName = (app.candidate?.fullName || '').toLowerCase().includes(kw);
        const matchEmail = (app.candidate?.email || '').toLowerCase().includes(kw);
        const matchJob = (app.job?.title || '').toLowerCase().includes(kw);
        const matchCode = (app.job?.requestCode || '').toLowerCase().includes(kw);
        if (!matchName && !matchEmail && !matchJob && !matchCode) return false;
      }

      if (statusFilter !== 'ALL') {
        if (statusFilter === 'WAIT_INTERVIEW') {
          if (
            app.currentStatus !== 'PENDING_SCHEDULE' &&
            app.currentStatus !== 'INTERVIEW_SCHEDULED' &&
            app.currentStatus !== 'INTERVIEW'
          ) {
            return false;
          }
        } else if (statusFilter === 'SENT_TO_LEADER') {
          if (app.currentStatus !== 'SENT_TO_LEADER' && app.currentStatus !== 'SCREENING') {
            return false;
          }
        } else if (app.currentStatus !== statusFilter) {
          return false;
        }
      }

      if (sourceFilter !== 'ALL') {
        const appSource = app.source || 'Website công ty';
        if (appSource !== sourceFilter) return false;
      }

      return true;
    });

    return [...res].sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sortOrder === 'NEWEST' ? tb - ta : ta - tb;
    });
  }, [applications, keyword, statusFilter, sourceFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const filteredReviewers = reviewers.filter((r) => {
    if (!leaderSearch.trim()) return true;
    const kw = leaderSearch.toLowerCase();
    return (
      r.fullName.toLowerCase().includes(kw) ||
      (r.departmentName || '').toLowerCase().includes(kw) ||
      (r.positionName || '').toLowerCase().includes(kw)
    );
  });

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'APPLIED':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-amber-50 text-amber-800 border border-amber-200">
            ● Chờ duyệt CV
          </span>
        );
      case 'SENT_TO_LEADER':
      case 'SCREENING':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-orange-50 text-orange-800 border border-orange-200">
            ● Leader đánh giá
          </span>
        );
      case 'PENDING_SCHEDULE':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-sky-50 text-sky-800 border border-sky-200">
            ● Chờ lập lịch PV
          </span>
        );
      case 'INTERVIEW_SCHEDULED':
      case 'INTERVIEW':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-indigo-50 text-indigo-800 border border-indigo-200">
            ● Chờ phỏng vấn
          </span>
        );
      case 'INTERVIEW_PASSED':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-violet-50 text-violet-800 border border-violet-200">
            ● Đạt PV
          </span>
        );
      case 'OFFER':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">
            ● Đã gửi Offer
          </span>
        );
      case 'WITHDRAWN':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-slate-100 text-slate-600 border border-slate-300">
            ● Rút hồ sơ
          </span>
        );
      case 'HIRED':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-emerald-50 text-emerald-700 border border-emerald-200">
            ● Trúng tuyển
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-rose-50 text-rose-700 border border-rose-200">
            ● Từ chối
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const handleUploadCv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCv(true);
    try {
      const res = await fileApi.uploadCv(file);
      setAddResumeUrl(res.fileUrl);
      setAddResumeName(res.fileName);
    } catch (err: any) {
      alert(err?.message || 'Tải file CV thất bại');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleSubmitManualCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onManualCreate) return;
    if (!addResumeUrl) {
      alert('Vui lòng tải lên file CV hoặc nhập đường dẫn CV.');
      return;
    }
    setSubmittingAdd(true);
    try {
      await onManualCreate({
        fullName: addFullName,
        email: addEmail,
        phone: addPhone,
        jobId: addJobId,
        source: addSource,
        experienceYears: addExp || undefined,
        expectedSalary: addSalary ? Number(addSalary) : undefined,
        resumeUrl: addResumeUrl,
        resumeFilename: addResumeName || 'CV_UngVien.pdf',
        coverLetter: addNote || undefined,
      });
      setAddModalOpen(false);
      setAddFullName('');
      setAddEmail('');
      setAddPhone('');
      setAddExp('');
      setAddSalary('');
      setAddResumeUrl('');
      setAddResumeName('');
      setAddNote('');
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể thêm mới ứng viên');
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleConfirmAssignLeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningApp || !selectedLeaderId) return;
    try {
      if (onAssignLeader) {
        await onAssignLeader(assigningApp.id, selectedLeaderId, assignNote);
      } else if (onUpdateStatus) {
        await onUpdateStatus(assigningApp.id, 'SENT_TO_LEADER', assignNote);
      }
      setAssigningApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể chỉ định Leader');
    }
  };

  const handleConfirmLeaderReview = async (approved: boolean) => {
    if (!reviewingApp) return;
    setSubmittingReview(true);
    try {
      if (onLeaderReview) {
        await onLeaderReview(reviewingApp.id, approved, leaderReviewNote);
      } else if (onUpdateStatus) {
        await onUpdateStatus(
          reviewingApp.id,
          approved ? 'PENDING_SCHEDULE' : 'REJECTED',
          leaderReviewNote
        );
      }
      setReviewingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể lưu đánh giá của Leader');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleConfirmInterviewEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evaluatingApp || !onUpdateStatus) return;
    try {
      const targetStatus: ApplicationStatus =
        evalResult === 'PASS' ? 'INTERVIEW_PASSED' : 'REJECTED';
      await onUpdateStatus(
        evaluatingApp.id,
        targetStatus,
        evalResult === 'FAIL' ? evalNote || 'Chưa đạt phỏng vấn' : undefined,
        evalNote || (evalResult === 'PASS' ? 'Đạt phỏng vấn' : 'Chưa đạt phỏng vấn')
      );
      setEvaluatingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể lưu kết quả phỏng vấn');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp || !onUpdateStatus) return;
    if (!rejectionReason.trim()) {
      alert('Vui lòng nhập lý do từ chối.');
      return;
    }
    try {
      await onUpdateStatus(rejectingApp.id, 'REJECTED', rejectionReason);
      setRejectingApp(null);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể từ chối hồ sơ');
    }
  };

  const handleConfirmSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offeringApp || !onUpdateStatus) return;
    try {
      await onUpdateStatus(
        offeringApp.id,
        'OFFER',
        undefined,
        offerNote.trim() || 'Đã gửi thư mời nhận việc (Offer Letter).'
      );
      setOfferingApp(null);
      setOfferNote('');
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể gửi Offer');
    }
  };

  const handleConfirmHire = async () => {
    if (!hiringApp || !onUpdateStatus) return;
    const candidateName = hiringApp.candidate?.fullName || 'Ứng viên';
    try {
      const updated = await onUpdateStatus(
        hiringApp.id,
        'HIRED',
        undefined,
        'Ứng viên nhận việc. Tự động khởi tạo hồ sơ nhân sự.'
      );
      setHiringApp(null);
      setHiredSuccessToast({
        candidateName,
        jobClosed: updated?.job?.status === 'CLOSED',
        jobTitle: updated?.job?.title || hiringApp.job?.title,
      });
      setTimeout(() => setHiredSuccessToast(null), 8000);
    } catch (err: any) {
      setHiringApp(null);
      setBusinessError(err?.message || 'Không thể hoàn tất tuyển dụng');
    }
  };

  const handleDelete = async (app: Application) => {
    if (!onDeleteApplication) return;
    if (!window.confirm(`Xóa hồ sơ ứng viên "${app.candidate?.fullName}"?`)) return;
    try {
      await onDeleteApplication(app.id);
    } catch (err: any) {
      setBusinessError(err?.message || 'Không thể xóa hồ sơ');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Danh sách ứng viên</h1>
          <p className="text-xs text-slate-500 mt-1">Quản trị toàn bộ ứng viên</p>
        </div>

        {canCreateApplication && (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm ứng viên</span>
          </button>
        )}
      </div>

      {/* Success Toast */}
      {hiredSuccessToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>
              Tuyển dụng thành công <strong>{hiredSuccessToast.candidateName}</strong>! Hệ thống đã
              tự động khởi tạo Hồ sơ nhân sự.
              {hiredSuccessToast.jobClosed && (
                <>
                  {' '}Yêu cầu <strong>{hiredSuccessToast.jobTitle || 'tuyển dụng'}</strong> đã đủ chỉ tiêu và <strong>tự động đóng</strong>.
                </>
              )}
            </span>
          </div>
          <Link to="/admin/employees" className="font-bold text-emerald-700 hover:underline">
            Mở Hồ sơ nhân sự →
          </Link>
        </div>
      )}

      {businessError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{businessError}</span>
          </div>
          <button onClick={() => setBusinessError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`bg-white p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${statusFilter === 'ALL'
              ? 'border-indigo-400 ring-1 ring-indigo-200'
              : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Tổng
            </div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{kpis.total}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('APPLIED');
            setPage(1);
          }}
          className={`bg-white p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${statusFilter === 'APPLIED'
              ? 'border-slate-400 ring-1 ring-slate-200'
              : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Chờ sàng lọc
            </div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{kpis.screening}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <CheckCircle className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('SENT_TO_LEADER');
            setPage(1);
          }}
          className={`bg-white p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${statusFilter === 'SENT_TO_LEADER'
              ? 'border-amber-400 ring-1 ring-amber-200'
              : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Leader đánh giá
            </div>
            <div className="text-xl font-black text-amber-600 mt-0.5">{kpis.leaderEval}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('WAIT_INTERVIEW');
            setPage(1);
          }}
          className={`bg-white p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${statusFilter === 'WAIT_INTERVIEW'
              ? 'border-blue-400 ring-1 ring-blue-200'
              : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Chờ phỏng vấn
            </div>
            <div className="text-xl font-black text-blue-600 mt-0.5">{kpis.waitInterview}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Calendar className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('HIRED');
            setPage(1);
          }}
          className={`col-span-2 sm:col-span-1 bg-white p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${statusFilter === 'HIRED'
              ? 'border-emerald-400 ring-1 ring-emerald-200'
              : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Trúng tuyển
            </div>
            <div className="text-xl font-black text-emerald-600 mt-0.5">{kpis.hired}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-end gap-3">
        <div className="flex-1 space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Tìm kiếm
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Tên, email, vị trí..."
              className="w-full bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl pl-9 pr-3 py-2 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Trạng thái
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="ALL">Tất cả</option>
            <option value="APPLIED">Chờ duyệt CV</option>
            <option value="SENT_TO_LEADER">Leader đánh giá</option>
            <option value="PENDING_SCHEDULE">Chờ lập lịch PV</option>
            <option value="INTERVIEW_SCHEDULED">Chờ phỏng vấn</option>
            <option value="INTERVIEW_PASSED">Đạt PV</option>
            <option value="OFFER">Đã gửi Offer</option>
            <option value="HIRED">Trúng tuyển</option>
            <option value="REJECTED">Từ chối</option>
            <option value="WITHDRAWN">Ứng viên rút đơn</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Nguồn
          </label>
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="ALL">Tất cả</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Sắp xếp
          </label>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'NEWEST' | 'OLDEST')}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="NEWEST">Mới nhất</option>
            <option value="OLDEST">Cũ nhất</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setKeyword('');
            setStatusFilter('ALL');
            setSourceFilter('ALL');
            setSortOrder('NEWEST');
            setPage(1);
          }}
          className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-xl inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Xóa bộ lọc</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Tên</th>
                <th className="py-3.5 px-4">Vị trí</th>
                <th className="py-3.5 px-4">Yêu cầu</th>
                <th className="py-3.5 px-4">Nguồn</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4">Ngày tạo</th>
                <th className="py-3.5 px-4">Lịch phỏng vấn</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-400">
                    Không tìm thấy hồ sơ ứng viên phù hợp.
                  </td>
                </tr>
              ) : (
                paginated.map((app) => {
                  const scheduledInv = interviewByAppId.get(app.id);
                  const interviewerName =
                    scheduledInv?.interviewer?.fullName || scheduledInv?.interviewerName;

                  return (
                    <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Name + Email */}
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/admin/candidates/${app.id}`}
                          className="flex items-center gap-3 group"
                        >
                          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {(app.candidate?.fullName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 group-hover:text-indigo-600 truncate">
                              {app.candidate?.fullName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[170px]">
                              {app.candidate?.email}
                            </div>
                          </div>
                        </Link>
                      </td>

                      {/* Job Title */}
                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {app.job?.title}
                      </td>

                      {/* Request Code */}
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/admin/jobs/${app.job?.id}`}
                          className="font-mono font-semibold text-indigo-600 hover:underline text-[11px]"
                        >
                          {app.job?.requestCode || `RR-${app.job?.id}`}
                        </Link>
                      </td>

                      {/* Source */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {app.source || 'Website công ty'}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(app.currentStatus)}
                      </td>

                      {/* Created Date */}
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {formatDate(app.createdAt)}
                      </td>

                      {/* Interview / Leader Column (Interactive) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {app.currentStatus === 'APPLIED' && (
                          canAssignLeader ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAssigningApp(app);
                                setAssignNote('');
                                setLeaderSearch('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px]"
                            >
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>Gửi Leader</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Chờ HR gửi Leader</span>
                          )
                        )}

                        {(app.currentStatus === 'SENT_TO_LEADER' ||
                          app.currentStatus === 'SCREENING') && (
                            <div className="flex items-center gap-1.5">
                              {canReviewApp(app) ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewingApp(app);
                                    setLeaderReviewNote(app.leaderReviewNote || '');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px]"
                                  title="Nhấn để duyệt CV"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>
                                    Đã gửi Leader ({app.assignedLeader?.fullName?.split(' ').pop() || 'Leader'})
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-amber-700 font-medium">
                                  Đang chờ {app.assignedLeader?.fullName || 'Leader'} duyệt
                                </span>
                              )}
                            </div>
                          )}

                        {app.currentStatus === 'PENDING_SCHEDULE' && (
                          canScheduleInterview ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/interviews?scheduleAppId=${app.id}`)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-[11px]"
                            >
                              Tạo lịch phỏng vấn
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Chờ HR lập lịch</span>
                          )
                        )}

                        {(app.currentStatus === 'INTERVIEW_SCHEDULED' ||
                          app.currentStatus === 'INTERVIEW') && (
                            <div className="flex items-center gap-1.5">
                              {interviewerName && (
                                <Link
                                  to={
                                    scheduledInv
                                      ? `/admin/interviews/${scheduledInv.id}`
                                      : `/admin/interviews?search=${encodeURIComponent(
                                        app.candidate?.fullName || ''
                                      )}`
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-semibold text-[11px]"
                                >
                                  <UserIcon className="w-3 h-3" />
                                  <span>{interviewerName}</span>
                                </Link>
                              )}
                              {scheduledInv && canEvaluateAppInterview(scheduledInv) ? (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/admin/interviews/${scheduledInv.id}`)}
                                  className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10.5px]"
                                >
                                  Chấm điểm PV
                                </button>
                              ) : !scheduledInv && canEvaluateInterview ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEvaluatingApp(app);
                                    setEvalResult('PASS');
                                    setEvalNote('');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10.5px]"
                                >
                                  Đánh giá
                                </button>
                              ) : null}
                            </div>
                          )}

                        {app.currentStatus === 'INTERVIEW_PASSED' && (
                          canSendOffer || canHire ? (
                            <div className="flex items-center gap-1.5">
                              {canSendOffer && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOfferingApp(app);
                                    setOfferNote('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-bold text-[11px]"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>Gửi Offer</span>
                                </button>
                              )}
                              {canHire && (
                                <button
                                  type="button"
                                  onClick={() => setHiringApp(app)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>Tuyển dụng</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-violet-700 font-semibold">Đạt PV • Chờ HR Offer</span>
                          )
                        )}

                        {app.currentStatus === 'OFFER' && (
                          canHire ? (
                            <button
                              type="button"
                              onClick={() => setHiringApp(app)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Chốt Tuyển dụng</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-fuchsia-700 font-semibold">Đã gửi Offer</span>
                          )
                        )}

                        {app.currentStatus === 'HIRED' && (
                          <Link
                            to={`/admin/interviews?search=${encodeURIComponent(
                              app.candidate?.fullName || ''
                            )}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-semibold text-[11px]"
                          >
                            <UserIcon className="w-3 h-3" />
                            <span>
                              {interviewerName ||
                                app.assignedLeader?.fullName ||
                                'Đã hoàn tất'}
                            </span>
                          </Link>
                        )}

                        {(app.currentStatus === 'REJECTED' || app.currentStatus === 'WITHDRAWN') && (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/candidates/${app.id}`)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            title="Xem chi tiết ứng viên"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canDeleteApplication && (
                            <button
                              type="button"
                              onClick={() => handleDelete(app)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Xóa hồ sơ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Hiển thị{' '}
            <strong>
              {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} -{' '}
              {Math.min(safePage * PAGE_SIZE, filtered.length)}
            </strong>{' '}
            trong số <strong>{filtered.length}</strong> kết quả
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`w-7 h-7 rounded-full text-xs font-bold transition-colors ${p === safePage
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Gửi CV cho Leader đánh giá (Image 5) */}
      {assigningApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-slate-900">
                Gửi CV cho Leader đánh giá
              </h3>
              <button
                onClick={() => setAssigningApp(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600">
              Ứng viên:{' '}
              <strong className="text-slate-900">{assigningApp.candidate?.fullName}</strong>{' '}
              <span className="text-slate-400">({assigningApp.job?.title})</span>
            </div>

            <form onSubmit={handleConfirmAssignLeader} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700">
                  Chọn Leader tiếp nhận đánh giá *
                </label>

                <input
                  type="text"
                  value={leaderSearch}
                  onChange={(e) => setLeaderSearch(e.target.value)}
                  placeholder="Tìm kiếm Leader theo tên, phòng ban..."
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                />

                <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                  {filteredReviewers.map((r) => {
                    const selected = selectedLeaderId === r.id;
                    return (
                      <label
                        key={r.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selected
                            ? 'bg-amber-50/70 border-amber-400'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        <input
                          type="radio"
                          name="selectedLeader"
                          checked={selected}
                          onChange={() => setSelectedLeaderId(r.id)}
                          className="mt-0.5 accent-indigo-600"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900">{r.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {r.positionName || 'Team Leader'} •{' '}
                            {r.departmentName || 'Phòng Công Nghệ'}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Ghi chú gửi Leader (không bắt buộc)
                </label>
                <textarea
                  rows={2}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Nhập ghi chú hoặc yêu cầu đánh giá cho Leader..."
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningApp(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-xl shadow-xs"
                >
                  Xác nhận gửi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Thêm ứng viên thủ công */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">Thêm ứng viên mới</h3>
              <button
                onClick={() => setAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitManualCandidate}
              className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Họ và tên *</label>
                  <input
                    type="text"
                    required
                    value={addFullName}
                    onChange={(e) => setAddFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Email *</label>
                  <input
                    type="email"
                    required
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Số điện thoại</label>
                  <input
                    type="text"
                    value={addPhone}
                    onChange={(e) => setAddPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Yêu cầu tuyển dụng *</label>
                  <select
                    required
                    value={addJobId}
                    onChange={(e) => setAddJobId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.requestCode ? `[${j.requestCode}] ` : ''}
                        {j.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Nguồn ứng viên</label>
                  <select
                    value={addSource}
                    onChange={(e) => setAddSource(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Kinh nghiệm</label>
                  <input
                    type="text"
                    value={addExp}
                    onChange={(e) => setAddExp(e.target.value)}
                    placeholder="Ví dụ: 2 năm"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Lương mong muốn</label>
                  <input
                    type="number"
                    value={addSalary}
                    onChange={(e) => setAddSalary(e.target.value)}
                    placeholder="20000000"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">Tải lên CV (PDF/DOCX) *</label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCv ? 'Đang tải...' : 'Chọn file CV'}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleUploadCv}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={addResumeUrl}
                    onChange={(e) => setAddResumeUrl(e.target.value)}
                    placeholder="Hoặc dán URL CV..."
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                {addResumeName && (
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    Đã chọn: {addResumeName}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Ghi chú</label>
                <textarea
                  rows={2}
                  value={addNote}
                  onChange={(e) => setAddNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd || uploadingCv}
                  className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl"
                >
                  {submittingAdd ? 'Đang lưu...' : 'Lưu ứng viên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Leader Review */}
      {reviewingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">
                Leader đánh giá CV: {reviewingApp.candidate?.fullName}
              </h3>
              <button onClick={() => setReviewingApp(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={leaderReviewNote}
              onChange={(e) => setLeaderReviewNote(e.target.value)}
              placeholder="Nhận xét chuyên môn của Leader..."
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:outline-none"
            />
            <div className="flex justify-end gap-2">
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

      {/* Modal: Evaluate Interview Result */}
      {evaluatingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">
                Đánh giá kết quả PV: {evaluatingApp.candidate?.fullName}
              </h3>
              <button onClick={() => setEvaluatingApp(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmInterviewEval} className="space-y-4 text-xs">
              <div className="flex gap-4">
                <label className="flex items-center gap-1.5 font-bold text-emerald-700 cursor-pointer">
                  <input
                    type="radio"
                    checked={evalResult === 'PASS'}
                    onChange={() => setEvalResult('PASS')}
                    className="accent-emerald-600"
                  />
                  <span>Đạt phỏng vấn</span>
                </label>
                <label className="flex items-center gap-1.5 font-bold text-rose-700 cursor-pointer">
                  <input
                    type="radio"
                    checked={evalResult === 'FAIL'}
                    onChange={() => setEvalResult('FAIL')}
                    className="accent-rose-600"
                  />
                  <span>Không đạt</span>
                </label>
              </div>
              <textarea
                rows={3}
                value={evalNote}
                onChange={(e) => setEvalNote(e.target.value)}
                placeholder="Ghi chú kết quả buổi phỏng vấn..."
                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEvaluatingApp(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  Lưu kết quả
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reject */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-rose-700">
                Từ chối hồ sơ: {rejectingApp.candidate?.fullName}
              </h3>
              <button onClick={() => setRejectingApp(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="space-y-4 text-xs">
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Nhập lý do từ chối..."
                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
                >
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Send Offer */}
      {offeringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-fuchsia-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-fuchsia-700">
                Gửi Thư Mời Nhận Việc (Offer): {offeringApp.candidate?.fullName}
              </h3>
              <button onClick={() => setOfferingApp(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmSendOffer} className="space-y-4">
              <textarea
                rows={3}
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                placeholder="Nhập thông tin mức lương đề xuất, ngày dự kiến nhận việc, ghi chú gửi ứng viên..."
                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-fuchsia-500"
              />
              <div className="flex justify-end gap-2">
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
                  Gửi Offer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Hire Confirmation */}
      {hiringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-emerald-200 space-y-4 text-xs">
            <h3 className="font-extrabold text-base text-emerald-700 flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              <span>Xác nhận tuyển dụng & Tạo Nhân sự</span>
            </h3>
            <p className="text-slate-600">
              Chuyển <strong>{hiringApp.candidate?.fullName}</strong> sang trạng thái{' '}
              <strong>Trúng tuyển (HIRED)</strong> và tự động khởi tạo hồ sơ nhân sự trong phân hệ
              HRM?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setHiringApp(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmHire}
                className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
              >
                Xác nhận tuyển dụng
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
