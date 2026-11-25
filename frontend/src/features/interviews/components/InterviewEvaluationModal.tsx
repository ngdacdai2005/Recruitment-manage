import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Interview, InterviewEvaluation } from '@/types';

interface InterviewEvaluationModalProps {
  interview: Interview | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (evaluation: InterviewEvaluation) => Promise<void>;
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const formatScheduleChip = (val?: string): string => {
  if (!val) return 'Chưa xếp lịch';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.replace('T', ', ');
  const datePart = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
};

const getAverageLabel = (avg: number): string => {
  if (avg >= 9) return 'Xuất sắc';
  if (avg >= 7.5) return 'Đánh giá tốt';
  if (avg >= 6) return 'Đạt yêu cầu';
  return 'Cần cải thiện';
};

export const InterviewEvaluationModal: React.FC<InterviewEvaluationModalProps> = ({
  interview,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [techScore, setTechScore] = useState(8);
  const [commScore, setCommScore] = useState(8);
  const [probScore, setProbScore] = useState(8);
  const [teamScore, setTeamScore] = useState(9);
  const [generalNotes, setGeneralNotes] = useState('');
  const [result, setResult] = useState<'PASS' | 'FAIL' | 'PENDING'>('PASS');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !interview) return;
    if (interview.evaluation) {
      setTechScore(interview.evaluation.technicalScore ?? 8);
      setCommScore(interview.evaluation.communicationScore ?? 8);
      setProbScore(interview.evaluation.problemSolvingScore ?? 8);
      setTeamScore(interview.evaluation.teamworkScore ?? 9);
      setGeneralNotes(interview.evaluation.generalNotes || '');
      setResult(interview.evaluation.result || 'PASS');
    } else {
      setTechScore(8);
      setCommScore(8);
      setProbScore(8);
      setTeamScore(9);
      setGeneralNotes('');
      setResult('PASS');
    }
  }, [isOpen, interview?.id]);

  if (!isOpen || !interview) return null;

  const candidateName =
    interview.application?.candidate?.fullName || interview.candidateName || 'Ứng viên';
  const jobTitle =
    interview.application?.job?.title || interview.jobTitle || 'Vị trí tuyển dụng';
  const initials = getInitials(candidateName);
  const avgScore = (techScore + commScore + probScore + teamScore) / 4;

  const criteria = [
    {
      key: 'tech',
      title: 'Chuyên môn',
      subtitle: 'Kiến thức và kỹ năng thực tế',
      value: techScore,
      onChange: setTechScore,
    },
    {
      key: 'comm',
      title: 'Giao tiếp',
      subtitle: 'Trình bày rõ ràng, chủ động',
      value: commScore,
      onChange: setCommScore,
    },
    {
      key: 'prob',
      title: 'Giải quyết vấn đề',
      subtitle: 'Tư duy logic và cách tiếp cận',
      value: probScore,
      onChange: setProbScore,
    },
    {
      key: 'team',
      title: 'Làm việc nhóm',
      subtitle: 'Phối hợp và tiếp nhận phản hồi',
      value: teamScore,
      onChange: setTeamScore,
    },
  ];

  const conclusions: {
    value: 'PASS' | 'PENDING' | 'FAIL';
    title: string;
    subtitle: string;
    activeClass: string;
  }[] = [
    {
      value: 'PASS',
      title: 'Đạt',
      subtitle: 'Chuyển vòng tiếp theo',
      activeClass: 'border-emerald-400 bg-emerald-50/40 ring-1 ring-emerald-200',
    },
    {
      value: 'PENDING',
      title: 'Cân nhắc',
      subtitle: 'Cần thảo luận thêm',
      activeClass: 'border-amber-400 bg-amber-50/40 ring-1 ring-amber-200',
    },
    {
      value: 'FAIL',
      title: 'Chưa đạt',
      subtitle: 'Dừng quy trình',
      activeClass: 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        technicalScore: techScore,
        communicationScore: commScore,
        problemSolvingScore: probScore,
        teamworkScore: teamScore,
        generalNotes: generalNotes.trim(),
        result,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              VÒNG PHỎNG VẤN CHUYÊN MÔN
            </div>
            <h3 className="font-extrabold text-lg text-slate-900 mt-0.5">
              Phiếu đánh giá phỏng vấn
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Dark Candidate & Avg Score Card */}
            <div className="bg-slate-900 text-white rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm sm:text-base text-white truncate">
                    {candidateName}
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {jobTitle} · {formatScheduleChip(interview.scheduledAt)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:border-l sm:border-slate-700/80 sm:pl-5 shrink-0 justify-between sm:justify-end">
                <div className="text-left sm:text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ĐIỂM TRUNG BÌNH
                  </div>
                  <div className="text-xs font-semibold text-slate-200 mt-0.5">
                    {getAverageLabel(avgScore)}
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-white tabular-nums tracking-tight">
                  {avgScore.toFixed(1)}
                </div>
              </div>
            </div>

            {/* 2x2 Evaluation Criteria */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-900">
                Tiêu chí đánh giá{' '}
                <span className="font-medium text-slate-400">(thang điểm 1–10)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {criteria.map((item) => {
                  const pct = ((item.value - 1) / 9) * 100;
                  return (
                    <div
                      key={item.key}
                      className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-xs text-slate-900">{item.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.subtitle}</div>
                        </div>
                        <div className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-600 font-extrabold text-sm tabular-nums shrink-0">
                          {item.value}
                          <span className="text-[11px] font-medium text-indigo-400">/10</span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={item.value}
                        onChange={(e) => item.onChange(Number(e.target.value))}
                        style={{
                          background: `linear-gradient(to right, #4f46e5 0%, #4f46e5 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`,
                        }}
                        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                      />

                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>Cần cải thiện</span>
                        <span>Xuất sắc</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* General Notes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-900">Nhận xét tổng quan</label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {generalNotes.length}/500
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={500}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Ghi lại điểm mạnh, điểm cần cải thiện và lưu ý cho vòng tiếp theo..."
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-2xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 placeholder-slate-400 resize-none"
              />
            </div>

            {/* Conclusion 3-card radio selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900">Kết luận</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {conclusions.map((c) => {
                  const selected = result === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setResult(c.value)}
                      className={`p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                        selected
                          ? c.activeClass
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">{c.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{c.subtitle}</div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] text-slate-400">
              Thông tin chỉ hiển thị nội bộ
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-200 transition-colors"
              >
                {submitting ? 'Đang lưu...' : 'Lưu phiếu đánh giá'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default InterviewEvaluationModal;
