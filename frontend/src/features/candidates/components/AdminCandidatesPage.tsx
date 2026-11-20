import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  FileText, 
  Download, 
  Mail, 
  Phone, 
  ExternalLink, 
  X, 
  Calendar, 
  Briefcase,
  UserCheck,
  CheckCircle,
  Clock,
  AlertCircle,
  Filter,
  Check,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  ChevronRight,
  ArrowRight,
  Kanban,
  RotateCcw,
  Building2,
  ShieldCheck,
  Eye,
  Send,
  UserX
} from 'lucide-react';
import { Application, ApplicationStatus, Job } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { applicationApi, Reviewer } from '@/api/applicationApi';
import { ApplicationDetailDrawer } from '@/features/applications/components/ApplicationDetailDrawer';
import { Link } from 'react-router-dom';

interface AdminCandidatesPageProps {
  applications: Application[];
  jobs?: Job[];
  onUpdateStatus?: (appId: number, toStatus: ApplicationStatus, reason?: string) => Promise<void> | void;
  onAssignLeader?: (appId: number, leaderId: number, note?: string) => Promise<void> | void;
  onLeaderReview?: (appId: number, approved: boolean, note?: string) => Promise<void> | void;
}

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

const formatCurrency = (amount?: number) => {
  if (!amount) return 'Thỏa thuận';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

export const AdminCandidatesPage: React.FC<AdminCandidatesPageProps> = ({ 
  applications,
  jobs = [],
  onUpdateStatus,
  onAssignLeader,
  onLeaderReview
}) => {
  const { currentUser, currentRole } = useAuth();
  
  // Filter state
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [jobFilter, setJobFilter] = useState<string>('ALL');
  const [leaderFilter, setLeaderFilter] = useState<string>('ALL');

  // Drawer & Modal state
  const [selectedAppDetail, setSelectedAppDetail] = useState<Application | null>(null);

  // Assign Leader modal state
  const [assigningApp, setAssigningApp] = useState<Application | null>(null);
  const [selectedLeaderId, setSelectedLeaderId] = useState<number | null>(null);
  const [assignNote, setAssignNote] = useState('');
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [loadingReviewers, setLoadingReviewers] = useState(false);

  // Quick Leader Review modal state
  const [reviewingApp, setReviewingApp] = useState<Application | null>(null);
  const [leaderReviewNote, setLeaderReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Interview Evaluation modal state
  const [evaluatingApp, setEvaluatingApp] = useState<Application | null>(null);
  const [evalResult, setEvalResult] = useState<'PASS' | 'FAIL'>('PASS');
  const [evalNote, setEvalNote] = useState('');

  // Rejection modal state
  const [rejectingApp, setRejectingApp] = useState<Application | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Hire Confirmation modal state
  const [hiringApp, setHiringApp] = useState<Application | null>(null);
  const [hiredSuccessToast, setHiredSuccessToast] = useState<{ candidateName: string } | null>(null);

  // Toast / Error
  const [businessError, setBusinessError] = useState<string | null>(null);

  // Columns specification (consistent with Kanban & Drawer)
  const columns: { id: ApplicationStatus; title: string; color: string; badgeBg: string }[] = [
    { id: 'APPLIED', title: '1. Đã ứng tuyển', color: 'border-slate-300', badgeBg: 'bg-slate-100 text-slate-700' },
    { id: 'SENT_TO_LEADER', title: '2. Leader đánh giá CV', color: 'border-amber-300', badgeBg: 'bg-amber-100 text-amber-800' },
    { id: 'PENDING_SCHEDULE', title: '3. Chờ lập lịch PV', color: 'border-blue-300', badgeBg: 'bg-blue-100 text-blue-800' },
    { id: 'INTERVIEW_SCHEDULED', title: '4. Chờ phỏng vấn', color: 'border-indigo-300', badgeBg: 'bg-indigo-100 text-indigo-800' },
    { id: 'INTERVIEW_PASSED', title: '5. Đạt PV / Chờ việc', color: 'border-purple-300', badgeBg: 'bg-purple-100 text-purple-800' },
    { id: 'HIRED', title: '6. Tuyển dụng thành công', color: 'border-emerald-400', badgeBg: 'bg-emerald-100 text-emerald-800' },
    { id: 'REJECTED', title: '7. Từ chối hồ sơ', color: 'border-rose-300', badgeBg: 'bg-rose-100 text-rose-800' },
  ];

  // Fetch Reviewers / Leaders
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
        setReviewers([
          { id: 3, fullName: 'Phạm Công Nghệ (Tech Leader)', email: 'leader@recruitment.com' }
        ]);
        setSelectedLeaderId(3);
      })
      .finally(() => {
        setLoadingReviewers(false);
      });
  }, []);

  // Filter calculations
  const filtered = applications.filter(app => {
    // Search keyword
    if (keyword.trim()) {
      const kw = keyword.toLowerCase();
      const matchName = (app.candidate?.fullName || '').toLowerCase().includes(kw);
      const matchEmail = (app.candidate?.email || '').toLowerCase().includes(kw);
      const matchPhone = (app.candidate?.phone || '').toLowerCase().includes(kw);
      const matchJob = (app.job?.title || '').toLowerCase().includes(kw);
      if (!matchName && !matchEmail && !matchPhone && !matchJob) return false;
    }

    // Status filter
    if (statusFilter !== 'ALL' && app.currentStatus !== statusFilter) {
      return false;
    }

    // Job filter
    if (jobFilter !== 'ALL' && app.job?.id?.toString() !== jobFilter) {
      return false;
    }

    // Leader filter
    if (leaderFilter === 'MY' && currentUser) {
      return app.assignedLeader?.id === currentUser.id || app.assignedLeader?.email === currentUser.email;
    }

    return true;
  });

  // Status counts for badge chips
  const countByStatus: Record<string, number> = {
    ALL: applications.length,
    APPLIED: applications.filter(a => a.currentStatus === 'APPLIED').length,
    SENT_TO_LEADER: applications.filter(a => a.currentStatus === 'SENT_TO_LEADER' || a.currentStatus === 'SCREENING').length,
    PENDING_SCHEDULE: applications.filter(a => a.currentStatus === 'PENDING_SCHEDULE').length,
    INTERVIEW_SCHEDULED: applications.filter(a => a.currentStatus === 'INTERVIEW_SCHEDULED' || a.currentStatus === 'INTERVIEW').length,
    INTERVIEW_PASSED: applications.filter(a => a.currentStatus === 'INTERVIEW_PASSED' || a.currentStatus === 'OFFER').length,
    HIRED: applications.filter(a => a.currentStatus === 'HIRED').length,
    REJECTED: applications.filter(a => a.currentStatus === 'REJECTED').length,
  };

  // Helper status badge styling
  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'APPLIED':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-slate-100 text-slate-700 border border-slate-200">1. Đã ứng tuyển</span>;
      case 'SENT_TO_LEADER':
      case 'SCREENING':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-amber-50 text-amber-800 border border-amber-200">2. Chờ Leader duyệt CV</span>;
      case 'PENDING_SCHEDULE':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-blue-50 text-blue-800 border border-blue-200">3. Chờ lập lịch PV</span>;
      case 'INTERVIEW_SCHEDULED':
      case 'INTERVIEW':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-indigo-50 text-indigo-800 border border-indigo-200">4. Chờ phỏng vấn</span>;
      case 'INTERVIEW_PASSED':
      case 'OFFER':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-purple-50 text-purple-800 border border-purple-200">5. Đạt PV / Chờ việc</span>;
      case 'HIRED':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-max">
          <Sparkles className="w-3 h-3 text-emerald-600" />
          <span>6. Tuyển dụng thành công</span>
        </span>;
      case 'REJECTED':
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-rose-50 text-rose-800 border border-rose-200">Từ chối</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full font-bold text-[10.5px] bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  // Handlers for modal submissions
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
      setBusinessError(`Không thể chỉ định Leader: ${err?.message || 'Bạn không có quyền hoặc có lỗi xảy ra.'}`);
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
          leaderReviewNote || (approved ? 'Leader đã duyệt CV đạt tiêu chuẩn' : 'CV chưa phù hợp yêu cầu chuyên môn')
        );
      }
      setReviewingApp(null);
    } catch (err: any) {
      setBusinessError(`Không thể lưu kết quả duyệt CV: ${err?.message || 'Bạn không có quyền hoặc có lỗi xảy ra.'}`);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleConfirmInterviewEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evaluatingApp || !onUpdateStatus) return;

    try {
      const targetStatus: ApplicationStatus = evalResult === 'PASS' ? 'INTERVIEW_PASSED' : 'REJECTED';
      await onUpdateStatus(evaluatingApp.id, targetStatus, evalNote || (evalResult === 'PASS' ? 'Kết quả phỏng vấn: ĐẠT' : 'Kết quả phỏng vấn: CHƯA ĐẠT'));
      setEvaluatingApp(null);
    } catch (err: any) {
      setBusinessError(`Không thể lưu kết quả đánh giá phỏng vấn: ${err?.message || 'Bạn không có quyền hoặc có lỗi xảy ra.'}`);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp || !onUpdateStatus) return;

    if (!rejectionReason.trim()) {
      alert('Vui lòng nhập lý do từ chối hồ sơ ứng viên theo quy định.');
      return;
    }

    try {
      await onUpdateStatus(rejectingApp.id, 'REJECTED', rejectionReason);
      setRejectingApp(null);
    } catch (err: any) {
      setBusinessError(`Không thể từ chối hồ sơ: ${err?.message || 'Bạn không có quyền hoặc có lỗi xảy ra.'}`);
    }
  };

  const handleConfirmHire = async () => {
    if (!hiringApp || !onUpdateStatus) return;
    const candidateName = hiringApp.candidate?.fullName || 'Ứng viên';
    try {
      await onUpdateStatus(hiringApp.id, 'HIRED', 'Ứng viên nhận việc ngày đầu tiên. Tự động khởi tạo hồ sơ nhân sự.');
      setHiringApp(null);
      setHiredSuccessToast({ candidateName });
      setTimeout(() => {
        setHiredSuccessToast(null);
      }, 8000);
    } catch (err: any) {
      setBusinessError(`Không thể hoàn tất tuyển dụng: ${err?.message || 'Bạn không có quyền hoặc có lỗi xảy ra.'}`);
    }
  };

  return (
    <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-indigo-200">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>Kho Hồ Sơ Ứng Viên & Trung Tâm Duyệt Tuyển Dụng</span>
                <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full border border-indigo-200 uppercase">
                  ATS Operational Hub
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Nơi quản lý tập trung và thực hiện toàn bộ thao tác duyệt: Sơ lọc CV ➔ Chỉ định Leader thẩm định ➔ Xếp lịch PV ➔ Đánh giá kết quả ➔ Phê duyệt tuyển dụng.
              </p>
            </div>
          </div>
        </div>

        {/* Action Link to Kanban Pipeline View */}
        <div className="flex items-center gap-3">
          <Link
            to="/admin/pipeline"
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
          >
            <Kanban className="w-4 h-4 text-indigo-400" />
            <span>Xem Kanban Pipeline (Tự động cập nhật)</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </Link>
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
              <p className="text-emerald-700 text-xs mt-0.5">
                Hệ thống đã tự động cấp Mã nhân viên và khởi tạo Hồ sơ nhân sự tại phân hệ HRM (Hồ sơ nhân sự).
              </p>
            </div>
          </div>
          <Link
            to="/admin/employees"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-colors shadow-xs flex items-center gap-1.5 shrink-0"
          >
            <span>Mở Hồ Sơ Nhân Sự</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Business Error alert */}
      {businessError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{businessError}</span>
          </div>
          <button onClick={() => setBusinessError(null)} className="text-rose-500 hover:text-rose-700 font-bold">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Interactive Status Summary Badges (Quick Filter Chips) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setStatusFilter('ALL')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span>Tất cả hồ sơ</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'ALL' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {countByStatus.ALL}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('APPLIED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'APPLIED'
              ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span>1. Đã ứng tuyển</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'APPLIED' ? 'bg-slate-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {countByStatus.APPLIED}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('SENT_TO_LEADER')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'SENT_TO_LEADER'
              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
              : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
          }`}
        >
          <span>2. Chờ Leader duyệt</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'SENT_TO_LEADER' ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-800'}`}>
            {countByStatus.SENT_TO_LEADER}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('PENDING_SCHEDULE')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'PENDING_SCHEDULE'
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50'
          }`}
        >
          <span>3. Chờ lập lịch PV</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'PENDING_SCHEDULE' ? 'bg-blue-700 text-white' : 'bg-blue-100 text-blue-800'}`}>
            {countByStatus.PENDING_SCHEDULE}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('INTERVIEW_SCHEDULED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'INTERVIEW_SCHEDULED'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <span>4. Chờ phỏng vấn</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'INTERVIEW_SCHEDULED' ? 'bg-indigo-700 text-white' : 'bg-indigo-100 text-indigo-800'}`}>
            {countByStatus.INTERVIEW_SCHEDULED}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('INTERVIEW_PASSED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'INTERVIEW_PASSED'
              ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
              : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-50'
          }`}
        >
          <span>5. Đạt PV / Chờ việc</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'INTERVIEW_PASSED' ? 'bg-purple-700 text-white' : 'bg-purple-100 text-purple-800'}`}>
            {countByStatus.INTERVIEW_PASSED}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('HIRED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'HIRED'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          <span>6. Đã tuyển (Hired)</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'HIRED' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
            {countByStatus.HIRED}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('REJECTED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
            statusFilter === 'REJECTED'
              ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
              : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
          }`}
        >
          <span>Từ chối</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${statusFilter === 'REJECTED' ? 'bg-rose-700 text-white' : 'bg-rose-100 text-rose-800'}`}>
            {countByStatus.REJECTED}
          </span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên ứng viên, email, số điện thoại hoặc vị trí tuyển dụng..."
            className="w-full bg-slate-50 border border-slate-200 text-xs text-slate-900 rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white transition-all font-medium"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Job Filter */}
          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2.5 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả vị trí tuyển dụng</option>
            {(jobs.length > 0 ? jobs : Array.from(new Map(applications.filter(a => a?.job?.id).map(a => [a.job.id, a.job])).values())).map(j => (
              <option key={j.id} value={j.id.toString()}>{j.title}</option>
            ))}
          </select>

          {/* Leader Quick Filter */}
          {(currentRole === 'ROLE_LEADER' || currentRole === 'ROLE_ADMIN') && (
            <select
              value={leaderFilter}
              onChange={(e) => setLeaderFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2.5 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="ALL">Tất cả thẩm định</option>
              <option value="MY">Chỉ hồ sơ tôi thẩm định</option>
            </select>
          )}

          {/* Reset Filters */}
          {(keyword || statusFilter !== 'ALL' || jobFilter !== 'ALL' || leaderFilter !== 'ALL') && (
            <button
              onClick={() => {
                setKeyword('');
                setStatusFilter('ALL');
                setJobFilter('ALL');
                setLeaderFilter('ALL');
              }}
              className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl font-medium transition-colors flex items-center gap-1"
              title="Đặt lại bộ lọc"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Xóa lọc</span>
            </button>
          )}
        </div>
      </div>

      {/* Candidates Table (Operational Hub) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Ứng viên</th>
                <th className="py-3.5 px-4">Vị trí ứng tuyển</th>
                <th className="py-3.5 px-4">Liên hệ</th>
                <th className="py-3.5 px-4">Leader phụ trách</th>
                <th className="py-3.5 px-4">Bản CV nộp</th>
                <th className="py-3.5 px-4">Trạng thái vòng tuyển</th>
                <th className="py-3.5 px-4 text-center">Thao tác duyệt & Đánh giá</th>
                <th className="py-3.5 px-4 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <Users className="w-10 h-10 mx-auto text-slate-300 mb-2 stroke-1" />
                    <p className="font-bold text-sm text-slate-600">Không tìm thấy hồ sơ ứng viên phù hợp</p>
                    <p className="text-[11px] text-slate-400 mt-1">Vui lòng điều chỉnh lại bộ lọc hoặc từ khóa tìm kiếm.</p>
                  </td>
                </tr>
              ) : (
                filtered.map(app => {
                  const isHired = app.currentStatus === 'HIRED';
                  const isRejected = app.currentStatus === 'REJECTED';

                  return (
                    <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Candidate info */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {app.candidate?.fullName ? app.candidate.fullName.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">{app.candidate?.fullName || 'Ứng viên'}</div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{app.candidate?.headline || 'Chưa cập nhật tiêu đề'}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">Ngày nộp: {formatDate(app.createdAt)}</div>
                          </div>
                        </div>
                      </td>

                      {/* Job info */}
                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-900">{app.job?.title || 'Vị trí tuyển dụng'}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                            {app.job?.department?.name || 'Phòng Kỹ thuật'}
                          </span>
                        </div>
                        <div className="text-[11px] text-indigo-600 font-semibold mt-1">
                          {formatCurrency(app.expectedSalary)}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-4 px-4 space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{app.candidate?.email || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{app.candidate?.phone || '0912 345 678'}</span>
                        </div>
                      </td>

                      {/* Assigned Leader */}
                      <td className="py-4 px-4">
                        {app.assignedLeader ? (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 font-bold text-[11px]">
                              <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span className="truncate max-w-[120px]">{app.assignedLeader.fullName}</span>
                            </div>
                            {app.leaderReviewNote && (
                              <p className="text-[10px] text-slate-500 italic truncate max-w-[150px]" title={app.leaderReviewNote}>
                                "{app.leaderReviewNote}"
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400 italic">Chưa chỉ định</span>
                            {!isHired && !isRejected && (
                              <button
                                onClick={() => {
                                  setAssigningApp(app);
                                  setAssignNote('');
                                }}
                                className="px-2 py-0.5 text-[10.5px] bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold border border-amber-200 rounded-lg transition-colors"
                              >
                                + Chỉ định
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* CV Link */}
                      <td className="py-4 px-4">
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800 font-semibold p-1.5 rounded-lg hover:bg-indigo-50/60 transition-colors"
                          title="Mở file CV của ứng viên"
                        >
                          <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span className="truncate max-w-[130px]">{app.resumeFilename || 'CV_UngVien.pdf'}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                        </a>
                      </td>

                      {/* Current Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(app.currentStatus)}
                      </td>

                      {/* Operational Action Buttons */}
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {/* Stage 1: APPLIED -> Gửi Leader hoặc Từ chối */}
                          {app.currentStatus === 'APPLIED' && (
                            <>
                              <button
                                onClick={() => {
                                  setAssigningApp(app);
                                  setAssignNote('');
                                }}
                                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 shadow-2xs"
                              >
                                <Send className="w-3 h-3 text-amber-600" />
                                <span>Gửi Leader</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRejectingApp(app);
                                  setRejectionReason('');
                                }}
                                className="px-2 py-1 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg font-semibold text-[11px] transition-all"
                                title="Từ chối hồ sơ sơ loại"
                              >
                                <UserX className="w-3 h-3" />
                              </button>
                            </>
                          )}

                          {/* Stage 2: SENT_TO_LEADER / SCREENING -> Leader Duyệt CV hoặc Từ chối */}
                          {(app.currentStatus === 'SENT_TO_LEADER' || app.currentStatus === 'SCREENING') && (
                            <>
                              <button
                                onClick={() => {
                                  setReviewingApp(app);
                                  setLeaderReviewNote(app.leaderReviewNote || '');
                                }}
                                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 shadow-2xs"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>Leader duyệt CV</span>
                              </button>
                            </>
                          )}

                          {/* Stage 3: PENDING_SCHEDULE -> HR Lập lịch phỏng vấn */}
                          {app.currentStatus === 'PENDING_SCHEDULE' && (
                            <>
                              <button
                                onClick={() => {
                                  if (onUpdateStatus) {
                                    onUpdateStatus(app.id, 'INTERVIEW_SCHEDULED', 'HR đã hoàn tất lên lịch phỏng vấn cho ứng viên.');
                                  }
                                }}
                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 shadow-2xs"
                              >
                                <Calendar className="w-3 h-3" />
                                <span>Xếp lịch PV</span>
                              </button>
                              <Link
                                to="/admin/interviews"
                                className="px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg font-semibold text-[11px] transition-colors"
                                title="Mở lịch phỏng vấn"
                              >
                                Lịch
                              </Link>
                            </>
                          )}

                          {/* Stage 4: INTERVIEW_SCHEDULED / INTERVIEW -> Đánh giá phỏng vấn */}
                          {(app.currentStatus === 'INTERVIEW_SCHEDULED' || app.currentStatus === 'INTERVIEW') && (
                            <>
                              <button
                                onClick={() => {
                                  setEvaluatingApp(app);
                                  setEvalResult('PASS');
                                  setEvalNote('');
                                }}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 shadow-2xs"
                              >
                                <CheckCircle className="w-3 h-3" />
                                <span>Đánh giá PV</span>
                              </button>
                            </>
                          )}

                          {/* Stage 5: INTERVIEW_PASSED / OFFER -> Tuyển dụng & Khởi tạo nhân sự */}
                          {(app.currentStatus === 'INTERVIEW_PASSED' || app.currentStatus === 'OFFER') && (
                            <>
                              <button
                                onClick={() => {
                                  setHiringApp(app);
                                }}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 shadow-xs"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Tuyển dụng (Hired)</span>
                              </button>
                            </>
                          )}

                          {/* Stage 6: HIRED -> Xem Hồ sơ nhân sự */}
                          {isHired && (
                            <Link
                              to="/admin/employees"
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[11px] transition-colors flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3 text-emerald-600" />
                              <span>Xem Nhân viên</span>
                            </Link>
                          )}

                          {/* REJECTED */}
                          {isRejected && (
                            <span className="text-[11px] text-slate-400 italic">
                              {app.rejectionReason ? `Lý do: ${app.rejectionReason.slice(0, 20)}...` : 'Đã kết thúc'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Detail Drawer Button */}
                      <td className="py-4 px-4 text-right">
                        <button
                          onClick={() => setSelectedAppDetail(app)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem hồ sơ</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer: Detailed Candidate View, History & Review Controls */}
      <ApplicationDetailDrawer
        application={selectedAppDetail}
        isOpen={!!selectedAppDetail}
        onClose={() => setSelectedAppDetail(null)}
        onMoveCandidate={(app, targetStatus) => {
          if (onUpdateStatus) {
            onUpdateStatus(app.id, targetStatus);
          }
        }}
        onAssignLeaderClick={(app) => {
          setAssigningApp(app);
          setAssignNote('');
        }}
        onRejectClick={(app) => {
          setRejectingApp(app);
          setRejectionReason('');
        }}
        onLeaderReview={onLeaderReview}
        columns={columns}
      />

      {/* MODAL 1: Assign Leader Modal */}
      {assigningApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900">Phân Công Leader Thẩm Định CV</h3>
              </div>
              <button onClick={() => setAssigningApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAssignLeader} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
                <p className="text-slate-500">Ứng viên: <strong className="text-slate-800">{assigningApp.candidate?.fullName}</strong></p>
                <p className="text-slate-500">Vị trí: <strong className="text-indigo-600">{assigningApp.job?.title}</strong></p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Chọn Leader chuyên môn: <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedLeaderId || ''}
                  onChange={(e) => setSelectedLeaderId(Number(e.target.value))}
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
                >
                  {reviewers.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} ({r.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Ghi chú cho Leader (Tùy chọn):</label>
                <textarea
                  rows={3}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Ví dụ: Nhờ anh đánh giá kinh nghiệm Java Spring Boot và thiết kế CSDL của bạn này..."
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningApp(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-sm shadow-amber-200 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Xác nhận & Gửi Leader</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Leader Quick Review Modal */}
      {reviewingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900">Leader Đánh Giá Kết Quả CV</h3>
              </div>
              <button onClick={() => setReviewingApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
                <p className="text-slate-500">Ứng viên: <strong className="text-slate-800">{reviewingApp.candidate?.fullName}</strong></p>
                <p className="text-slate-500">Vị trí: <strong className="text-indigo-600">{reviewingApp.job?.title}</strong></p>
                <a
                  href={reviewingApp.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline mt-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Mở xem file CV ({reviewingApp.resumeFilename || 'CV_UngVien.pdf'})</span>
                </a>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Nhận xét chuyên môn & kiến thức kỹ thuật:
                </label>
                <textarea
                  rows={3}
                  value={leaderReviewNote}
                  onChange={(e) => setLeaderReviewNote(e.target.value)}
                  placeholder="Nhập đánh giá kinh nghiệm, kỹ năng lập trình, tư duy giải quyết vấn đề..."
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleConfirmLeaderReview(false)}
                  className="px-4 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span>Không đạt (Từ chối)</span>
                </button>
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleConfirmLeaderReview(true)}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm shadow-emerald-200 flex items-center gap-1.5"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>Duyệt đạt (Chuyển HR lập lịch PV)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Interview Evaluation Modal */}
      {evaluatingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <CheckCircle className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900">Đánh Giá Kết Quả Phỏng Vấn</h3>
              </div>
              <button onClick={() => setEvaluatingApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmInterviewEval} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
                <p className="text-slate-500">Ứng viên: <strong className="text-slate-800">{evaluatingApp.candidate?.fullName}</strong></p>
                <p className="text-slate-500">Vị trí: <strong className="text-indigo-600">{evaluatingApp.job?.title}</strong></p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Kết luận phỏng vấn:</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setEvalResult('PASS')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      evalResult === 'PASS'
                        ? 'bg-purple-50 border-purple-400 text-purple-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4 text-purple-600" />
                    <span>Đạt PV (Chờ việc)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEvalResult('FAIL')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      evalResult === 'FAIL'
                        ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsDown className="w-4 h-4 text-rose-600" />
                    <span>Không đạt (Từ chối)</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Nhận xét buổi phỏng vấn & Phản hồi:</label>
                <textarea
                  rows={3}
                  value={evalNote}
                  onChange={(e) => setEvalNote(e.target.value)}
                  placeholder="Ghi nhận đánh giá về chuyên môn, thái độ, mức độ phù hợp văn hóa..."
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEvaluatingApp(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-xs font-bold text-white rounded-xl transition-colors shadow-sm flex items-center gap-1.5 ${
                    evalResult === 'PASS'
                      ? 'bg-purple-600 hover:bg-purple-700 shadow-purple-200'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Lưu kết quả đánh giá</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Reject Modal */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900">Từ Chối Hồ Sơ Ứng Viên</h3>
              </div>
              <button onClick={() => setRejectingApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <p className="text-xs text-slate-600">
                Bạn đang từ chối hồ sơ của <strong className="text-slate-900">{rejectingApp.candidate?.fullName}</strong> cho vị trí <strong className="text-indigo-600">{rejectingApp.job?.title}</strong>.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Lý do từ chối hồ sơ: <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ví dụ: Chưa đáp ứng số năm kinh nghiệm yêu cầu, kỳ vọng lương chưa tương thích..."
                  required
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-sm shadow-rose-200"
                >
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Hire Confirmation Modal (Highlights Auto HRM Employee Generation) */}
      {hiringApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">Xác Nhận Tuyển Dụng & Khởi Tạo Nhân Sự</h3>
                  <p className="text-[11px] text-emerald-700 font-semibold">Tự động kết nối ATS với phân hệ Quản lý Nhân sự (HRM)</p>
                </div>
              </div>
              <button onClick={() => setHiringApp(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-700">
              <p className="leading-relaxed">
                Bạn đang chuẩn bị hoàn tất tuyển dụng cho ứng viên <strong className="text-slate-900 font-bold">{hiringApp.candidate?.fullName}</strong> nhận việc chính thức vào vị trí <strong className="text-indigo-600 font-bold">{hiringApp.job?.title}</strong>.
              </p>

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2.5">
                <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Hệ thống tự động thực thi các hành động sau:
                </p>
                <ul className="space-y-1.5 pl-5 list-disc text-emerald-900 text-[11.5px]">
                  <li>Chuyển trạng thái tuyển dụng sang <strong>Tuyển dụng thành công (HIRED)</strong>.</li>
                  <li>Tự động khởi tạo <strong>Hồ sơ nhân viên (Employee)</strong> trong CSDL nhân sự.</li>
                  <li>Cấp phát tự động <strong>Mã nhân viên (EMP-xxx)</strong> và gán vào phòng ban <strong>{hiringApp.job?.department?.name || 'Kỹ thuật'}</strong>.</li>
                  <li>Kích hoạt tài khoản nhân viên nội bộ và thiết lập hợp đồng thử việc tiêu chuẩn.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHiringApp(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmHire}
                className="px-6 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-md shadow-emerald-200 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Xác nhận tuyển & Tạo hồ sơ</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
