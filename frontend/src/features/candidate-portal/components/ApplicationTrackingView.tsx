import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Calendar,
  MapPin,
  AlertCircle,
  Check,
  FileCheck2,
  Award,
  XCircle,
  CheckCircle2,
  Gift,
  LogOut,
} from 'lucide-react';
import { Application, ApplicationHistory, ApplicationStatus } from '@/types';
import { applicationApi } from '@/api';
import { useRealtimeEvent } from '@/context/RealtimeContext';
import {
  formatViDate,
  formatViDateTime,
  getApplicationStatusMeta,
  normalizeCanonicalStatus,
} from '@/utils/applicationStatus';

interface ApplicationTrackingPageProps {
  application: Application;
  onBack: () => void;
  onApplicationUpdated?: (updated: Application) => void;
}

interface StageDef {
  id: ApplicationStatus;
  title: string;
  desc: string;
  matchStatuses: ApplicationStatus[];
}

const TRACKING_STAGES: StageDef[] = [
  {
    id: 'APPLIED',
    title: 'Đã tiếp nhận hồ sơ',
    desc: 'Hồ sơ ứng tuyển đã được tiếp nhận an toàn vào hệ thống tuyển dụng.',
    matchStatuses: ['APPLIED'],
  },
  {
    id: 'SENT_TO_LEADER',
    title: 'Sàng lọc & Thẩm định CV',
    desc: 'HR và Trưởng bộ phận chuyên môn xem xét độ phù hợp về kỹ năng và kinh nghiệm.',
    matchStatuses: ['SENT_TO_LEADER', 'SCREENING', 'ASSESSMENT'],
  },
  {
    id: 'PENDING_SCHEDULE',
    title: 'CV Đạt — Chờ sắp xếp lịch phỏng vấn',
    desc: 'CV của bạn đã vượt qua vòng sàng lọc. HR đang điều phối khung giờ phỏng vấn.',
    matchStatuses: ['PENDING_SCHEDULE'],
  },
  {
    id: 'INTERVIEW_SCHEDULED',
    title: 'Phỏng vấn chuyên môn & Văn hóa',
    desc: 'Tham gia trao đổi cùng Tech Lead / Trưởng bộ phận (Online hoặc tại văn phòng).',
    matchStatuses: ['INTERVIEW_SCHEDULED', 'INTERVIEW'],
  },
  {
    id: 'INTERVIEW_PASSED',
    title: 'Đạt phỏng vấn',
    desc: 'Hội đồng phỏng vấn đánh giá đạt yêu cầu chuyên môn và văn hóa.',
    matchStatuses: ['INTERVIEW_PASSED'],
  },
  {
    id: 'OFFER',
    title: 'Thư đề nghị nhận việc (Offer Letter)',
    desc: 'Trao đổi mức đãi ngộ, ngày nhận việc và xác nhận đồng ý gia nhập công ty.',
    matchStatuses: ['OFFER'],
  },
  {
    id: 'HIRED',
    title: 'Tuyển dụng thành công',
    desc: 'Chào mừng bạn chính thức gia nhập đội ngũ công ty!',
    matchStatuses: ['HIRED'],
  },
];

const STAGE_ORDER: ApplicationStatus[] = TRACKING_STAGES.map((s) => s.id);

export const ApplicationTrackingPage: React.FC<ApplicationTrackingPageProps> = ({
  application: initialApplication,
  onBack,
  onApplicationUpdated,
}) => {
  const [application, setApplication] = useState<Application>(initialApplication);
  const [history, setHistory] = useState<ApplicationHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [offerNote, setOfferNote] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [showWithdrawBox, setShowWithdrawBox] = useState(false);

  useEffect(() => {
    setApplication(initialApplication);
  }, [initialApplication]);

  const loadHistory = useCallback(async (appId: number, showSpinner = true) => {
    if (showSpinner) setLoadingHistory(true);
    try {
      const res = await applicationApi.getApplicationTracking(appId);
      setHistory(res || []);
    } catch (err) {
      console.warn('Could not load application tracking history:', err);
      if (showSpinner) setHistory([]);
    } finally {
      if (showSpinner) setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(application.id, true);
  }, [application.id, loadHistory]);

  useRealtimeEvent(
    ['APPLICATION_UPDATED', 'INTERVIEW_UPDATED', 'VISIBILITY_SYNC'],
    () => {
      void loadHistory(application.id, false);
    }
  );

  // Tìm trạng thái gần nhất trước khi kết thúc nếu hồ sơ bị REJECTED hoặc WITHDRAWN
  const stoppedAtStageId = useMemo(() => {
    if (application.currentStatus !== 'REJECTED' && application.currentStatus !== 'WITHDRAWN') {
      return null;
    }
    const terminalEntry = [...history]
      .reverse()
      .find(
        (h) =>
          h.toStatus === application.currentStatus &&
          h.fromStatus &&
          h.fromStatus !== 'REJECTED' &&
          h.fromStatus !== 'WITHDRAWN'
      );
    if (terminalEntry?.fromStatus) {
      return normalizeCanonicalStatus(terminalEntry.fromStatus);
    }
    return 'SENT_TO_LEADER';
  }, [application.currentStatus, history]);

  const getStageInfo = (stage: StageDef) => {
    const historyEntry = [...history]
      .reverse()
      .find((h) => stage.matchStatuses.includes(h.toStatus));

    const currentCanonical = normalizeCanonicalStatus(application.currentStatus);

    if (application.currentStatus === 'REJECTED' || application.currentStatus === 'WITHDRAWN') {
      const stopIdx = STAGE_ORDER.indexOf(stoppedAtStageId || 'SENT_TO_LEADER');
      const targetIdx = STAGE_ORDER.indexOf(stage.id);
      if (targetIdx < stopIdx) {
        return { state: 'COMPLETED' as const, entry: historyEntry };
      }
      if (targetIdx === stopIdx) {
        return {
          state: application.currentStatus === 'WITHDRAWN' ? ('WITHDRAWN' as const) : ('REJECTED' as const),
          entry: historyEntry,
        };
      }
      return { state: 'WAITING' as const, entry: undefined };
    }

    const currentIdx = STAGE_ORDER.indexOf(currentCanonical);
    const targetIdx = STAGE_ORDER.indexOf(stage.id);

    if (currentIdx === -1) {
      return { state: 'WAITING' as const, entry: historyEntry };
    }
    if (targetIdx < currentIdx || (application.currentStatus === 'HIRED' && stage.id === 'HIRED')) {
      return { state: 'COMPLETED' as const, entry: historyEntry };
    }
    if (targetIdx === currentIdx) {
      return { state: 'CURRENT' as const, entry: historyEntry };
    }
    return { state: 'WAITING' as const, entry: historyEntry };
  };

  const canWithdraw =
    application.currentStatus !== 'HIRED' &&
    application.currentStatus !== 'REJECTED' &&
    application.currentStatus !== 'WITHDRAWN';

  const handleOfferResponse = async (accept: boolean) => {
    setActionError(null);
    setActionLoading(true);
    try {
      const updated = await applicationApi.respondOffer(
        application.id,
        accept,
        offerNote.trim() || undefined
      );
      setApplication(updated);
      onApplicationUpdated?.(updated);
      await loadHistory(application.id);
    } catch (err: any) {
      setActionError(err?.message || 'Không thể gửi phản hồi Offer.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleWithdraw = async () => {
    setActionError(null);
    setActionLoading(true);
    try {
      const updated = await applicationApi.withdrawApplication(
        application.id,
        withdrawReason.trim() || undefined
      );
      setApplication(updated);
      setShowWithdrawBox(false);
      onApplicationUpdated?.(updated);
      await loadHistory(application.id);
    } catch (err: any) {
      setActionError(err?.message || 'Không thể rút hồ sơ.');
    } finally {
      setActionLoading(false);
    }
  };

  const statusMeta = getApplicationStatusMeta(application.currentStatus);
  const latestOfferHistory = [...history]
    .reverse()
    .find((h) => h.toStatus === 'OFFER');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        {canWithdraw && (
          <button
            type="button"
            onClick={() => setShowWithdrawBox((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Rút hồ sơ ứng tuyển</span>
          </button>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {showWithdrawBox && canWithdraw && (
        <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-rose-800">Xác nhận rút hồ sơ ứng tuyển</h3>
          <p className="text-xs text-slate-600">
            Sau khi rút hồ sơ, các lịch phỏng vấn đang chờ (nếu có) sẽ tự động hủy và bạn không thể khôi phục lại đơn này.
          </p>
          <textarea
            rows={2}
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
            placeholder="Lý do rút đơn (không bắt buộc)..."
            className="w-full p-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWithdrawBox(false)}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleWithdraw}
              className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl"
            >
              {actionLoading ? 'Đang xử lý...' : 'Xác nhận rút hồ sơ'}
            </button>
          </div>
        </div>
      )}

      {/* Header Application Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
              {application.job?.department?.name || 'Phòng ban'}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900">{application.job?.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {application.job?.location || 'Văn phòng công ty'}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Nộp ngày: {formatViDate(application.createdAt)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:items-end">
            <span className="text-xs text-slate-400 font-medium">Trạng thái hiện tại:</span>
            <span
              className={`text-xs sm:text-sm font-extrabold px-3 py-1 rounded-full mt-1 inline-flex items-center gap-1.5 ${statusMeta.badgeClass}`}
            >
              {application.currentStatus === 'HIRED' && <Award className="w-4 h-4" />}
              {application.currentStatus === 'INTERVIEW_SCHEDULED' && <Clock className="w-4 h-4" />}
              {statusMeta.label}
            </span>
          </div>
        </div>

        {application.rejectionReason && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>Phản hồi từ Bộ phận tuyển dụng</span>
            </div>
            <p className="leading-relaxed pl-5">{application.rejectionReason}</p>
          </div>
        )}
      </div>

      {/* Offer Action Card when status === OFFER */}
      {application.currentStatus === 'OFFER' && (
        <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-3xl border border-purple-200 p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-purple-950">
                Bạn đã nhận được Thư đề nghị nhận việc (Offer)!
              </h2>
              <p className="text-xs text-purple-800 leading-relaxed">
                {latestOfferHistory?.note ||
                  'Chúc mừng bạn đã vượt qua vòng phỏng vấn. Vui lòng xác nhận đồng ý hoặc phản hồi lại với bộ phận Tuyển dụng.'}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <textarea
              rows={2}
              value={offerNote}
              onChange={(e) => setOfferNote(e.target.value)}
              placeholder="Ghi chú gửi HR (VD: Ngày dự kiến có thể nhận việc hoặc lý do nếu từ chối)..."
              className="w-full p-3 text-xs bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleOfferResponse(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50"
              >
                Từ chối Offer
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleOfferResponse(true)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 shadow-sm flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{actionLoading ? 'Đang xử lý...' : 'Chấp nhận Offer & Nhận việc'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Stepper Timeline */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-8">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-600" />
              Dòng thời gian xử lý hồ sơ (Tracking Timeline)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Quy trình tuyển dụng minh bạch, cập nhật tự động theo từng bước xử lý từ hệ thống.
            </p>
          </div>
          {loadingHistory && (
            <span className="text-[11px] text-slate-400">Đang đồng bộ lịch sử...</span>
          )}
        </div>

        {/* Vertical Timeline Steps */}
        <div className="relative pl-6 sm:pl-8 space-y-8 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
          {TRACKING_STAGES.map((st, idx) => {
            const { state, entry } = getStageInfo(st);
            const dateLabel =
              entry?.createdAt
                ? formatViDateTime(entry.createdAt)
                : st.id === 'APPLIED'
                ? formatViDateTime(application.createdAt)
                : state === 'WAITING'
                ? 'Chờ cập nhật'
                : formatViDateTime(application.updatedAt);

            return (
              <div key={st.id} className="relative group">
                {/* Node icon */}
                <div
                  className={`absolute -left-6 sm:-left-8 top-0.5 w-6 sm:w-8 h-6 sm:h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                    state === 'COMPLETED'
                      ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                      : state === 'CURRENT'
                      ? 'bg-indigo-600 border-indigo-600 text-white ring-4 ring-indigo-100 animate-pulse'
                      : state === 'REJECTED' || state === 'WITHDRAWN'
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : 'bg-white border-slate-300 text-slate-400'
                  }`}
                >
                  {state === 'COMPLETED' ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : state === 'CURRENT' ? (
                    <span className="w-2 h-2 rounded-full bg-white" />
                  ) : state === 'REJECTED' || state === 'WITHDRAWN' ? (
                    <XCircle className="w-4 h-4" />
                  ) : (
                    <span className="text-[11px] font-bold">{idx + 1}</span>
                  )}
                </div>

                {/* Content card */}
                <div
                  className={`p-4 rounded-2xl border transition-all ${
                    state === 'CURRENT'
                      ? 'bg-indigo-50/50 border-indigo-200 shadow-sm'
                      : state === 'COMPLETED'
                      ? 'bg-white border-slate-200'
                      : state === 'REJECTED' || state === 'WITHDRAWN'
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-slate-50/50 border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h3
                      className={`font-bold text-sm ${
                        state === 'CURRENT'
                          ? 'text-indigo-900'
                          : state === 'REJECTED' || state === 'WITHDRAWN'
                          ? 'text-rose-900'
                          : 'text-slate-900'
                      }`}
                    >
                      {st.title}
                    </h3>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full self-start sm:self-auto ${
                        state === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : state === 'CURRENT'
                          ? 'bg-indigo-600 text-white'
                          : state === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : state === 'WITHDRAWN'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {state === 'COMPLETED'
                        ? 'Hoàn thành'
                        : state === 'CURRENT'
                        ? 'Đang xử lý'
                        : state === 'REJECTED'
                        ? 'Dừng tại bước này'
                        : state === 'WITHDRAWN'
                        ? 'Đã rút hồ sơ'
                        : 'Chờ cập nhật'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{st.desc}</p>

                  {entry?.note && (
                    <p className="text-xs text-indigo-800 bg-indigo-50/70 px-3 py-1.5 rounded-lg border border-indigo-100 mt-2">
                      {entry.note}
                    </p>
                  )}

                  <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>Mốc thời gian: {dateLabel}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Security / Confidentiality Note */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Lưu ý: Hệ thống chỉ hiển thị trạng thái công khai, các phiếu chấm điểm kỹ thuật và nhận xét đánh giá nội bộ của HR/Tech Lead được bảo mật.
          </span>
        </div>
      </div>
    </div>
  );
};
