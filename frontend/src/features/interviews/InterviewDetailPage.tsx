import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, User as UserIcon, FileCheck, X } from 'lucide-react';
import { Interview } from '@/types';
import { interviewApi } from '@/api';

const formatDate = (val?: string) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
};

const formatDateTime = (val?: string) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.replace('T', ' ');
  return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const formatTimeRange = (scheduledAt?: string, durationMinutes?: number) => {
  if (!scheduledAt) return '-';
  const start = new Date(scheduledAt);
  if (Number.isNaN(start.getTime())) return '-';
  const end = new Date(start.getTime() + (durationMinutes || 60) * 60000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${fmt(start)} - ${fmt(end)}`;
};

export const InterviewDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(true);
  const [evalModalOpen, setEvalModalOpen] = useState(false);

  // Evaluation State
  const [techScore, setTechScore] = useState(8);
  const [commScore, setCommScore] = useState(8);
  const [probScore, setProbScore] = useState(8);
  const [teamScore, setTeamScore] = useState(9);
  const [generalNotes, setGeneralNotes] = useState('');
  const [result, setResult] = useState<'PASS' | 'FAIL' | 'PENDING'>('PASS');
  const [submittingEval, setSubmittingEval] = useState(false);

  const loadDetail = () => {
    if (!id) return;
    setLoading(true);
    interviewApi
      .getInterviewById(Number(id))
      .then((res) => {
        setInterview(res);
        if (res?.evaluation) {
          setTechScore(res.evaluation.technicalScore);
          setCommScore(res.evaluation.communicationScore);
          setProbScore(res.evaluation.problemSolvingScore);
          setTeamScore(res.evaluation.teamworkScore);
          setGeneralNotes(res.evaluation.generalNotes || '');
          setResult(res.evaluation.result);
        }
      })
      .catch((err) => {
        console.warn('Could not load interview detail:', err);
        setInterview(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleSubmitEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interview) return;
    setSubmittingEval(true);
    try {
      await interviewApi.evaluateInterview(interview.id, {
        technicalScore: techScore,
        communicationScore: commScore,
        problemSolvingScore: probScore,
        teamworkScore: teamScore,
        generalNotes,
        result,
      });
      setEvalModalOpen(false);
      loadDetail();
    } catch (err: any) {
      alert(err?.message || 'Không thể lưu phiếu chấm điểm');
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleCancelInterview = async () => {
    if (!interview) return;
    const reason = window.prompt('Nhập lý do hủy lịch phỏng vấn (có thể bỏ trống):', '');
    if (reason === null) return;
    try {
      await interviewApi.cancelInterview(interview.id, reason || undefined);
      loadDetail();
    } catch (err: any) {
      alert(err?.message || 'Không thể hủy lịch phỏng vấn');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-indigo-600" />
        <p className="text-xs text-slate-500">Đang tải chi tiết lịch phỏng vấn...</p>
      </div>
    );
  }

  if (!interview) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-base font-bold text-slate-800">Không tìm thấy lịch phỏng vấn</p>
        <Link to="/admin/interviews" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Quay lại danh sách lịch phỏng vấn
        </Link>
      </div>
    );
  }

  const cand = interview.application?.candidate;
  const job = interview.application?.job;
  const candidateName = cand?.fullName || interview.candidateName || 'Ứng viên';
  const jobTitle = job?.title || interview.jobTitle || 'Vị trí tuyển dụng';
  const interviewerName =
    interview.interviewer?.fullName || interview.interviewerName || 'Người phỏng vấn';
  const initials = candidateName
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <Link to="/admin/dashboard" className="hover:text-slate-700">
            Tuyển dụng
          </Link>
          <span>/</span>
          <Link to="/admin/interviews" className="hover:text-slate-700">
            Lịch phỏng vấn
          </Link>
          <span>/</span>
          <span className="text-slate-800 font-semibold">Chi tiết</span>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/interviews')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại danh sách</span>
        </button>
      </div>

      {/* Main Content Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-rose-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
              {initials || 'UV'}
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Lịch phỏng vấn - {candidateName}
              </h1>
              <p className="text-xs text-slate-500">{jobTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                interview.status === 'COMPLETED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : interview.status === 'CANCELLED'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  interview.status === 'COMPLETED'
                    ? 'bg-emerald-500'
                    : interview.status === 'CANCELLED'
                    ? 'bg-rose-500'
                    : 'bg-indigo-500'
                }`}
              />
              {interview.status === 'COMPLETED'
                ? 'Đã hoàn thành'
                : interview.status === 'CANCELLED'
                ? 'Đã hủy'
                : interview.status === 'RESCHEDULED'
                ? 'Đã đổi lịch'
                : 'Đang chờ phỏng vấn'}
            </span>

            {(interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED') && (
              <button
                type="button"
                onClick={handleCancelInterview}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
              >
                <span>Hủy lịch</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setEvalModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>{interview.evaluation ? 'Sửa phiếu chấm' : 'Chấm điểm PV'}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interview Details */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-3">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Thông tin buổi phỏng vấn
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Ngày</div>
                  <div className="font-bold text-slate-900 mt-1">
                    {formatDate(interview.scheduledAt)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Thời gian</div>
                  <div className="font-bold text-slate-900 mt-1">
                    {formatTimeRange(interview.scheduledAt, interview.durationMinutes)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {interview.durationMinutes} phút
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Hình thức</div>
                  <div className="font-bold text-slate-900 mt-1">{interview.interviewType}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {interview.interviewType === 'ONLINE' ? 'Link họp' : 'Địa điểm'}
                  </div>
                  <div className="font-bold text-slate-900 mt-1 break-all">
                    {interview.locationOrLink || '-'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Trạng thái</div>
                  <div className="font-bold text-slate-900 mt-1">{interview.status}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Người tạo</div>
                  <div className="font-bold text-slate-900 mt-1">
                    {interview.application?.createdBy?.fullName || 'HR / Admin'}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Người phỏng vấn
              </h2>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-bold">
                <UserIcon className="w-3.5 h-3.5" />
                <span>{interviewerName}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ghi chú
              </h2>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                {interview.notes || 'Không có ghi chú'}
              </div>
            </div>

            {interview.evaluation && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                <div className="flex items-center justify-between font-bold text-emerald-900">
                  <span>Kết quả đánh giá: {interview.evaluation.result}</span>
                  <span>
                    Điểm TB:{' '}
                    {(
                      (interview.evaluation.technicalScore +
                        interview.evaluation.communicationScore +
                        interview.evaluation.problemSolvingScore +
                        interview.evaluation.teamworkScore) /
                      4
                    ).toFixed(1)}
                    /10
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-emerald-800">
                  <div>Chuyên môn: {interview.evaluation.technicalScore}/10</div>
                  <div>Giao tiếp: {interview.evaluation.communicationScore}/10</div>
                  <div>Giải quyết vấn đề: {interview.evaluation.problemSolvingScore}/10</div>
                  <div>Làm việc nhóm: {interview.evaluation.teamworkScore}/10</div>
                </div>
                {interview.evaluation.generalNotes && (
                  <p className="text-emerald-800 italic">"{interview.evaluation.generalNotes}"</p>
                )}
              </div>
            )}
          </div>

          {/* Right: Candidate Card & Summary */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Thông tin ứng viên</h3>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0">
                  {initials || 'UV'}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{candidateName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{cand?.email || '-'}</div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Trạng thái</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                    {interview.application?.currentStatus || '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Số điện thoại</span>
                  <span className="font-bold text-slate-800">{cand?.phone || '-'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Vị trí</span>
                  <span className="font-bold text-slate-800">{jobTitle}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Mã yêu cầu</span>
                  <span className="font-mono font-bold text-slate-800">
                    {job?.requestCode || (job?.id ? `RR-${job.id}` : '-')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-2">
                {job?.id && (
                  <Link
                    to={`/admin/jobs/${job.id}`}
                    className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-center transition-colors"
                  >
                    Xem yêu cầu tuyển dụng
                  </Link>
                )}
                {interview.application?.id && (
                  <Link
                    to={`/admin/candidates/${interview.application.id}`}
                    className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-center transition-colors"
                  >
                    Xem chi tiết ứng viên
                  </Link>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                Tóm tắt lịch phỏng vấn
              </h3>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mã ứng viên</span>
                <span className="font-bold text-slate-900">
                  {interview.application?.id || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mã phỏng vấn</span>
                <span className="font-bold text-slate-900">{interview.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Người phỏng vấn</span>
                <span className="font-bold text-slate-900">
                  {interview.interviewer?.id || interview.interviewerId || 1}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Thời gian hẹn</span>
                <span className="font-bold text-slate-900">
                  {formatDateTime(interview.scheduledAt)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Evaluation Modal */}
      {evalModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-slate-900">
                Phiếu đánh giá phỏng vấn
              </h3>
              <button onClick={() => setEvalModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitEval} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl">
                <div>
                  <label className="font-semibold text-slate-700">Chuyên môn: {techScore}</label>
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
                  <label className="font-semibold text-slate-700">Giao tiếp: {commScore}</label>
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
                  <label className="font-semibold text-slate-700">
                    Giải quyết vấn đề: {probScore}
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
                  <label className="font-semibold text-slate-700">
                    Làm việc nhóm: {teamScore}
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

              <textarea
                rows={3}
                required
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Nhận xét tổng quan..."
                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none"
              />

              <div className="flex gap-4">
                {(['PASS', 'FAIL', 'PENDING'] as const).map((r) => (
                  <label key={r} className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="radio"
                      checked={result === r}
                      onChange={() => setResult(r)}
                      className="accent-indigo-600"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEvalModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingEval}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  {submittingEval ? 'Đang lưu...' : 'Lưu phiếu đánh giá'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InterviewDetailPage;
