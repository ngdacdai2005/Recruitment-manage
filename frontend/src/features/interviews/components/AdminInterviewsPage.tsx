import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Plus,
  Video,
  User as UserIcon,
  X,
  FileCheck,
  Search,
  MapPin,
  Clock,
  AlertCircle,
  Eye,
} from 'lucide-react';
import {
  Interview,
  InterviewEvaluation,
  Application,
  User,
  LeaderInterviewSlot,
} from '@/types';
import { leaderSlotApi, ScheduleInterviewRequest } from '@/api';

interface AdminInterviewsPageProps {
  interviews: Interview[];
  applications: Application[];
  interviewers?: User[];
  initialSearch?: string;
  initialScheduleAppId?: number;
  onAddInterview: (req: ScheduleInterviewRequest) => Promise<void>;
  onRescheduleInterview?: (interviewId: number, req: ScheduleInterviewRequest) => Promise<void>;
  onCancelInterview?: (interviewId: number, reason?: string) => Promise<void>;
  onSaveEvaluation: (interviewId: number, evaluation: InterviewEvaluation) => Promise<void>;
}

const formatDateTime = (val?: string) => {
  if (!val) return 'Chưa xếp lịch';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ');
  return `${d.toLocaleDateString('vi-VN')} lúc ${d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const formatDateVi = (isoDate: string) => {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

export const AdminInterviewsPage: React.FC<AdminInterviewsPageProps> = ({
  interviews,
  applications,
  interviewers = [],
  initialSearch = '',
  initialScheduleAppId,
  onAddInterview,
  onRescheduleInterview,
  onCancelInterview,
  onSaveEvaluation,
}) => {
  const navigate = useNavigate();
  const [searchKeyword, setSearchKeyword] = useState(initialSearch);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(Boolean(initialScheduleAppId));
  const [reschedulingInterview, setReschedulingInterview] = useState<Interview | null>(null);
  const [cancellingInterview, setCancellingInterview] = useState<Interview | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [evaluatingInterview, setEvaluatingInterview] = useState<Interview | null>(null);

  // Schedule Form State (matching Image 8)
  const [selectedAppId, setSelectedAppId] = useState<number>(initialScheduleAppId || 0);
  const [interviewType, setInterviewType] = useState<'ONLINE' | 'OFFLINE'>('OFFLINE');
  const [interviewerId, setInterviewerId] = useState<number>(0);
  const [availableSlots, setAvailableSlots] = useState<LeaderInterviewSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<number | undefined>(undefined);

  const [interviewDate, setInterviewDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [locationOrLink, setLocationOrLink] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);

  // Evaluation Form
  const [techScore, setTechScore] = useState(8);
  const [commScore, setCommScore] = useState(8);
  const [probScore, setProbScore] = useState(8);
  const [teamScore, setTeamScore] = useState(9);
  const [generalNotes, setGeneralNotes] = useState('');
  const [result, setResult] = useState<'PASS' | 'FAIL' | 'PENDING'>('PASS');

  const selectedApplication = useMemo(
    () => applications.find((a) => a.id === selectedAppId) || null,
    [applications, selectedAppId]
  );

  // When selecting candidate, auto-select their assignedLeader if present
  useEffect(() => {
    if (selectedApplication?.assignedLeader?.id && !interviewerId) {
      setInterviewerId(selectedApplication.assignedLeader.id);
    }
  }, [selectedApplication, interviewerId]);

  // Load Leader's available slots whenever interviewerId changes
  useEffect(() => {
    if (!interviewerId) {
      setAvailableSlots([]);
      setSelectedSlotId(undefined);
      return;
    }
    setLoadingSlots(true);
    leaderSlotApi
      .getAvailableSlots(interviewerId)
      .then((res) => setAvailableSlots(res || []))
      .catch(() => setAvailableSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [interviewerId]);

  const handleSelectSlotChip = (slot: LeaderInterviewSlot) => {
    setSelectedSlotId(slot.id);
    setInterviewDate(slot.slotDate);
    setStartTime(slot.startTime.slice(0, 5));
    setEndTime(slot.endTime.slice(0, 5));
  };

  const handleCreateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedAppId) {
      setFormError('Vui lòng chọn ứng viên.');
      return;
    }
    if (!interviewerId) {
      setFormError('Vui lòng chọn người phỏng vấn (Leader).');
      return;
    }
    if (!interviewDate || !startTime || !endTime) {
      setFormError('Vui lòng chọn ngày và giờ phỏng vấn.');
      return;
    }
    if (!locationOrLink.trim()) {
      setFormError(
        interviewType === 'ONLINE'
          ? 'Vui lòng nhập link họp trực tuyến.'
          : 'Vui lòng nhập địa điểm phỏng vấn.'
      );
      return;
    }

    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const durationMinutes = Math.max(15, eh * 60 + em - (sh * 60 + sm));

    setSubmittingSchedule(true);
    try {
      const payload: ScheduleInterviewRequest = {
        applicationId: selectedAppId,
        interviewerId,
        scheduledAt: `${interviewDate}T${startTime}:00`,
        durationMinutes,
        interviewType,
        locationOrLink: locationOrLink.trim(),
        notes: notes.trim() || undefined,
        slotId: selectedSlotId,
      };
      if (reschedulingInterview && onRescheduleInterview) {
        await onRescheduleInterview(reschedulingInterview.id, payload);
      } else {
        await onAddInterview(payload);
      }
      setScheduleModalOpen(false);
      setReschedulingInterview(null);
      setSelectedSlotId(undefined);
      setLocationOrLink('');
      setNotes('');
    } catch (err: any) {
      setFormError(err?.message || 'Không thể lưu lịch phỏng vấn.');
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const openRescheduleModal = (inv: Interview) => {
    setFormError(null);
    setReschedulingInterview(inv);
    setSelectedAppId(inv.application?.id || inv.applicationId || 0);
    setInterviewerId(inv.interviewer?.id || inv.interviewerId || 0);
    setInterviewType(inv.interviewType === 'ONLINE' ? 'ONLINE' : 'OFFLINE');
    setLocationOrLink(inv.locationOrLink || '');
    setNotes(inv.notes || '');
    setSelectedSlotId(undefined);
    if (inv.scheduledAt) {
      const dt = new Date(inv.scheduledAt);
      if (!Number.isNaN(dt.getTime())) {
        setInterviewDate(inv.scheduledAt.slice(0, 10));
        const hh = String(dt.getHours()).padStart(2, '0');
        const mm = String(dt.getMinutes()).padStart(2, '0');
        setStartTime(`${hh}:${mm}`);
        const endDt = new Date(dt.getTime() + (inv.durationMinutes || 60) * 60000);
        setEndTime(
          `${String(endDt.getHours()).padStart(2, '0')}:${String(endDt.getMinutes()).padStart(2, '0')}`
        );
      }
    }
    setScheduleModalOpen(true);
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingInterview || !onCancelInterview) return;
    setSubmittingSchedule(true);
    try {
      await onCancelInterview(cancellingInterview.id, cancelReason.trim() || undefined);
      setCancellingInterview(null);
      setCancelReason('');
    } catch (err: any) {
      alert(err?.message || 'Không thể hủy lịch phỏng vấn.');
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const eligibleApplications = useMemo(
    () =>
      applications.filter(
        (a) =>
          !['REJECTED', 'WITHDRAWN', 'HIRED'].includes(a.currentStatus) ||
          a.id === selectedAppId
      ),
    [applications, selectedAppId]
  );

  const handleOpenEvaluation = (inv: Interview) => {
    setEvaluatingInterview(inv);
    if (inv.evaluation) {
      setTechScore(inv.evaluation.technicalScore);
      setCommScore(inv.evaluation.communicationScore);
      setProbScore(inv.evaluation.problemSolvingScore);
      setTeamScore(inv.evaluation.teamworkScore);
      setGeneralNotes(inv.evaluation.generalNotes || '');
      setResult(inv.evaluation.result);
    } else {
      setTechScore(8);
      setCommScore(8);
      setProbScore(8);
      setTeamScore(9);
      setGeneralNotes('Ứng viên nắm chắc kiến thức cơ bản, tư duy logic tốt.');
      setResult('PASS');
    }
  };

  const handleSaveEvalForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evaluatingInterview) return;

    await onSaveEvaluation(evaluatingInterview.id, {
      technicalScore: techScore,
      communicationScore: commScore,
      problemSolvingScore: probScore,
      teamworkScore: teamScore,
      generalNotes,
      result,
    });
    setEvaluatingInterview(null);
  };

  const filteredInterviews = useMemo(() => {
    if (!searchKeyword.trim()) return interviews;
    const kw = searchKeyword.toLowerCase();
    return interviews.filter((inv) => {
      const cand = inv.application?.candidate?.fullName || inv.candidateName || '';
      const job = inv.application?.job?.title || inv.jobTitle || '';
      const interviewer = inv.interviewer?.fullName || inv.interviewerName || '';
      return (
        cand.toLowerCase().includes(kw) ||
        job.toLowerCase().includes(kw) ||
        interviewer.toLowerCase().includes(kw)
      );
    });
  }, [interviews, searchKeyword]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Lịch phỏng vấn</h1>
          <p className="text-xs text-slate-500 mt-1">
            Điều phối lịch phỏng vấn theo khung giờ rảnh của Leader và chấm điểm chuyên môn
          </p>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setReschedulingInterview(null);
            setScheduleModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo lịch phỏng vấn</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          type="text"
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          placeholder="Tìm theo tên ứng viên, vị trí hoặc người phỏng vấn..."
          className="w-full text-xs bg-transparent focus:outline-none text-slate-800"
        />
        {searchKeyword && (
          <button
            type="button"
            onClick={() => setSearchKeyword('')}
            className="text-xs text-slate-400 hover:text-slate-700"
          >
            Xóa
          </button>
        )}
      </div>

      {/* Interviews List */}
      <div className="space-y-4">
        {filteredInterviews.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 shadow-2xs">
            <Calendar className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <p className="font-semibold text-sm text-slate-700">Chưa có lịch phỏng vấn nào</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Bấm "Tạo lịch phỏng vấn" để lên lịch với ứng viên và Leader.
            </p>
          </div>
        ) : (
          filteredInterviews.map((inv) => {
            const candidateName =
              inv.application?.candidate?.fullName || inv.candidateName || 'Ứng viên';
            const jobTitle = inv.application?.job?.title || inv.jobTitle || 'Vị trí tuyển dụng';
            const interviewerName =
              inv.interviewer?.fullName || inv.interviewerName || 'Người phỏng vấn';

            return (
              <div
                key={inv.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-5 hover:border-indigo-200 transition-colors"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        inv.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.status === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-800'
                          : inv.status === 'RESCHEDULED'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {inv.status}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                      {inv.interviewType} • {inv.durationMinutes} phút
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/admin/interviews/${inv.id}`}
                      className="font-extrabold text-base text-slate-900 hover:text-indigo-600 transition-colors"
                    >
                      {candidateName}
                    </Link>
                    <span className="text-slate-400">/</span>
                    <span className="text-xs font-semibold text-slate-600">{jobTitle}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                      {formatDateTime(inv.scheduledAt)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-indigo-600" />
                      Leader: {interviewerName}
                    </span>
                    {inv.locationOrLink && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                        {inv.locationOrLink}
                      </span>
                    )}
                  </div>

                  {inv.evaluation && (
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span>Kết quả: {inv.evaluation.result}</span>
                        <span className="text-[11px]">
                          Kỹ thuật: {inv.evaluation.technicalScore}/10 • Giao tiếp:{' '}
                          {inv.evaluation.communicationScore}/10
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-800 italic">
                        {inv.evaluation.generalNotes}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/interviews/${inv.id}`)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Chi tiết</span>
                  </button>

                  {inv.interviewType === 'ONLINE' && inv.locationOrLink && (
                    <a
                      href={inv.locationOrLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Link họp</span>
                    </a>
                  )}

                  {(inv.status === 'SCHEDULED' || inv.status === 'RESCHEDULED') && onRescheduleInterview && (
                    <button
                      type="button"
                      onClick={() => openRescheduleModal(inv)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors"
                    >
                      Đổi lịch
                    </button>
                  )}

                  {(inv.status === 'SCHEDULED' || inv.status === 'RESCHEDULED') && onCancelInterview && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancellingInterview(inv);
                        setCancelReason('');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                    >
                      Hủy lịch
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenEvaluation(inv)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 transition-colors flex items-center gap-1.5"
                  >
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>{inv.evaluation ? 'Xem / Sửa phiếu chấm' : 'Chấm điểm phỏng vấn'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Schedule Interview Modal (Image 8) */}
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">
                  {reschedulingInterview ? 'Đổi lịch phỏng vấn' : 'Tạo lịch phỏng vấn'}
                </h3>
                <p className="text-xs text-slate-500">
                  {reschedulingInterview
                    ? 'Cập nhật thời gian, địa điểm hoặc người phỏng vấn mới'
                    : 'Thiết lập thông tin buổi phỏng vấn cho ứng viên'}
                </p>
              </div>
              <button
                onClick={() => setScheduleModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateInterview} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                {/* Row 1: Candidate + Auto-filled Request */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">
                      Ứng viên <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      disabled={Boolean(reschedulingInterview)}
                      value={selectedAppId || ''}
                      onChange={(e) => setSelectedAppId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none disabled:bg-slate-50"
                    >
                      <option value="">-- Chọn ứng viên --</option>
                      {eligibleApplications.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.candidate?.fullName} - {a.job?.title} ({a.currentStatus})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-400">
                      Chọn ứng viên để tự động điền thông tin yêu cầu tuyển dụng
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Yêu cầu tuyển dụng</label>
                    <input
                      type="text"
                      readOnly
                      value={
                        selectedApplication
                          ? `${
                              selectedApplication.job?.requestCode
                                ? `[${selectedApplication.job.requestCode}] `
                                : ''
                            }${selectedApplication.job?.title || ''}`
                          : ''
                      }
                      placeholder="Chưa chọn ứng viên"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Row 2: Type + Interviewer */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Hình thức phỏng vấn</label>
                    <select
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value as 'ONLINE' | 'OFFLINE')}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                    >
                      <option value="OFFLINE">Offline</option>
                      <option value="ONLINE">Online</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">
                      Người phỏng vấn <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={interviewerId || ''}
                      onChange={(e) => {
                        setInterviewerId(Number(e.target.value));
                        setSelectedSlotId(undefined);
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                    >
                      <option value="">-- Chọn Leader --</option>
                      {interviewers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row 3: Leader Available Slots */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">
                    Các khung giờ Leader có thể
                  </label>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    {!interviewerId ? (
                      <p className="text-slate-400">
                        Chọn người phỏng vấn để tải khung giờ khả dụng
                      </p>
                    ) : loadingSlots ? (
                      <p className="text-slate-400">Đang tải khung giờ của Leader...</p>
                    ) : availableSlots.length === 0 ? (
                      <p className="text-slate-500">
                        Leader này chưa đăng ký khung giờ rảnh trong 2 tuần tới. Bạn vẫn có thể
                        chọn ngày giờ trực tiếp bên dưới.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {availableSlots.map((slot) => {
                          const active = selectedSlotId === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => handleSelectSlotChip(slot)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                                active
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {formatDateVi(slot.slotDate)} • {slot.startTime.slice(0, 5)} –{' '}
                                {slot.endTime.slice(0, 5)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 4: Date */}
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">
                    Ngày phỏng vấn <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>

                {/* Row 5: Start & End Time */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">
                      Giờ bắt đầu <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">
                      Giờ kết thúc <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                {/* Row 6: Location or Link */}
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">
                    {interviewType === 'ONLINE' ? 'Link họp trực tuyến' : 'Địa điểm'}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={locationOrLink}
                    onChange={(e) => setLocationOrLink(e.target.value)}
                    placeholder={
                      interviewType === 'ONLINE'
                        ? 'Ví dụ: https://meet.google.com/abc-defg-hij'
                        : 'Ví dụ: Phòng họp 3B, Tầng 3'
                    }
                    className="w-full md:w-1/2 px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>

                {/* Row 7: Notes */}
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Ghi chú</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ghi chú thêm về buổi phỏng vấn (nếu có)"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingSchedule}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs"
                >
                  {submittingSchedule
                    ? 'Đang lưu...'
                    : reschedulingInterview
                    ? 'Lưu thay đổi lịch'
                    : 'Tạo lịch phỏng vấn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Interview Modal */}
      {cancellingInterview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-rose-700">
                Hủy lịch phỏng vấn
              </h3>
              <button onClick={() => setCancellingInterview(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600">
              Bạn xác nhận hủy lịch phỏng vấn của{' '}
              <strong className="text-slate-900">
                {cancellingInterview.application?.candidate?.fullName || cancellingInterview.candidateName}
              </strong>
              ? Khung giờ Leader đã đặt (nếu có) sẽ được giải phóng.
            </p>
            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Nhập lý do hủy lịch (không bắt buộc)..."
                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancellingInterview(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submittingSchedule}
                  className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl"
                >
                  {submittingSchedule ? 'Đang hủy...' : 'Xác nhận hủy lịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interview Evaluation Sheet Modal */}
      {evaluatingInterview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden p-6 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Phiếu Đánh Giá Phỏng Vấn Chuyên Môn
                </h3>
                <p className="text-xs text-slate-500">
                  Ứng viên:{' '}
                  {evaluatingInterview.application?.candidate?.fullName ||
                    evaluatingInterview.candidateName}{' '}
                  - {evaluatingInterview.application?.job?.title || evaluatingInterview.jobTitle}
                </p>
              </div>
              <button
                onClick={() => setEvaluatingInterview(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEvalForm}
              className="flex-1 flex flex-col overflow-hidden pt-4"
            >
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Kiến thức chuyên môn (1-10): {techScore}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={techScore}
                      onChange={(e) => setTechScore(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Kỹ năng giao tiếp (1-10): {commScore}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={commScore}
                      onChange={(e) => setCommScore(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Giải quyết vấn đề (1-10): {probScore}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={probScore}
                      onChange={(e) => setProbScore(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Làm việc nhóm (1-10): {teamScore}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={teamScore}
                      onChange={(e) => setTeamScore(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Nhận xét tổng quan *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={generalNotes}
                    onChange={(e) => setGeneralNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Kết luận cuối cùng *
                  </label>
                  <div className="flex gap-4 pt-1">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer">
                      <input
                        type="radio"
                        name="evalResult"
                        checked={result === 'PASS'}
                        onChange={() => setResult('PASS')}
                        className="accent-emerald-600"
                      />
                      <span>PASS (Đạt)</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-rose-700 cursor-pointer">
                      <input
                        type="radio"
                        name="evalResult"
                        checked={result === 'FAIL'}
                        onChange={() => setResult('FAIL')}
                        className="accent-rose-600"
                      />
                      <span>FAIL (Chưa đạt)</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-amber-700 cursor-pointer">
                      <input
                        type="radio"
                        name="evalResult"
                        checked={result === 'PENDING'}
                        onChange={() => setResult('PENDING')}
                        className="accent-amber-600"
                      />
                      <span>PENDING (Cân nhắc)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setEvaluatingInterview(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  Lưu phiếu đánh giá
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
