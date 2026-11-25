import React, { useState } from 'react';
import {
  Calendar,
  Video,
  CheckCircle2,
  User,
  MapPin,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { Interview } from '@/types';
import { interviewApi } from '@/api';
import { formatViDateTime } from '@/utils/applicationStatus';

interface CandidateInterviewsPageProps {
  interviews: Interview[];
  onInterviewUpdated?: (updated: Interview) => void;
}

export const CandidateInterviewsPage: React.FC<CandidateInterviewsPageProps> = ({
  interviews,
  onInterviewUpdated,
}) => {
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleConfirm = async (inv: Interview) => {
    setFeedback(null);
    setSubmittingId(inv.id);
    try {
      const updated = await interviewApi.confirmCandidateInterview(inv.id);
      onInterviewUpdated?.(updated);
      setFeedback({ type: 'success', text: 'Đã xác nhận tham gia buổi phỏng vấn thành công!' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Không thể xác nhận lịch phỏng vấn.' });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRequestReschedule = async (invId: number) => {
    if (!rescheduleReason.trim()) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập lý do hoặc khung giờ bạn có thể tham gia.' });
      return;
    }
    setFeedback(null);
    setSubmittingId(invId);
    try {
      const updated = await interviewApi.requestCandidateReschedule(invId, rescheduleReason.trim());
      onInterviewUpdated?.(updated);
      setRescheduleId(null);
      setRescheduleReason('');
      setFeedback({
        type: 'success',
        text: 'Đã gửi đề xuất đổi lịch phỏng vấn tới bộ phận Tuyển dụng.',
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Không thể gửi yêu cầu đổi lịch.' });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Lịch Phỏng Vấn Của Tôi</h1>
        <p className="text-xs text-slate-500 mt-1">
          Theo dõi thời gian, người phỏng vấn, xác nhận tham gia và truy cập phòng họp trực tuyến.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {interviews.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800">Chưa có lịch phỏng vấn nào</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Khi hồ sơ của bạn vượt qua vòng sàng lọc sơ loại, chuyên viên tuyển dụng sẽ sắp xếp thời gian phỏng vấn phù hợp và gửi thông báo cho bạn.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.map((inv) => {
            const jobTitle = inv.application?.job?.title || inv.jobTitle || 'Vị trí tuyển dụng';
            const interviewerName =
              inv.interviewer?.fullName || inv.interviewerName || 'Hội đồng phỏng vấn';
            const isActive = inv.status === 'SCHEDULED' || inv.status === 'RESCHEDULED';
            const isConfirmed = Boolean(inv.notes?.includes('[Ứng viên đã xác nhận tham gia]'));
            const isRescheduleOpen = rescheduleId === inv.id;

            return (
              <div
                key={inv.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 hover:border-indigo-200 transition-colors"
              >
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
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
                        {inv.status === 'COMPLETED'
                          ? 'Đã hoàn thành'
                          : inv.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : inv.status === 'RESCHEDULED'
                          ? 'Đã cập nhật lịch'
                          : 'Sắp diễn ra'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        {inv.interviewType} • {inv.durationMinutes || 60} phút
                      </span>
                      {isConfirmed && isActive && (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Đã xác nhận tham gia
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-slate-900">{jobTitle}</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>
                          Thời gian:{' '}
                          <strong>{inv.scheduledAt ? formatViDateTime(inv.scheduledAt) : 'Chưa xếp lịch'}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>
                          Người phỏng vấn: <strong>{interviewerName}</strong>
                        </span>
                      </div>
                      {inv.locationOrLink && (
                        <div className="flex items-center gap-2 sm:col-span-2">
                          <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span>
                            {inv.interviewType === 'ONLINE' ? 'Link họp' : 'Địa điểm'}:{' '}
                            <strong>{inv.locationOrLink}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {inv.notes && (
                      <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100 whitespace-pre-line">
                        <span className="font-semibold text-slate-700">Ghi chú: </span>
                        {inv.notes}
                      </p>
                    )}
                  </div>

                  <div className="w-full md:w-auto flex flex-col gap-2 shrink-0">
                    {inv.locationOrLink && isActive && inv.interviewType === 'ONLINE' && (
                      <a
                        href={inv.locationOrLink}
                        target="_blank"
                        rel="noreferrer"
                        className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-200 transition-colors flex items-center justify-center gap-2"
                      >
                        <Video className="w-4 h-4" />
                        <span>Vào Google Meet</span>
                      </a>
                    )}

                    {isActive && !isConfirmed && (
                      <button
                        type="button"
                        disabled={submittingId === inv.id}
                        onClick={() => handleConfirm(inv)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Xác nhận tham gia</span>
                      </button>
                    )}

                    {isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleId(isRescheduleOpen ? null : inv.id);
                          setRescheduleReason('');
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Xin đổi lịch</span>
                      </button>
                    )}
                  </div>
                </div>

                {isRescheduleOpen && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Lý do & khung giờ bạn mong muốn đổi sang:
                    </label>
                    <textarea
                      rows={2}
                      value={rescheduleReason}
                      onChange={(e) => setRescheduleReason(e.target.value)}
                      placeholder="VD: Em bận lịch thi buổi sáng, em có thể phỏng vấn từ 14h00 cùng ngày hoặc ngày hôm sau..."
                      className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRescheduleId(null)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === inv.id}
                        onClick={() => handleRequestReschedule(inv.id)}
                        className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                      >
                        Gửi yêu cầu đổi lịch
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Helpful Interview Tips */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-6 text-white space-y-3">
        <h4 className="font-bold text-sm flex items-center gap-2 text-indigo-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          Lưu ý trước buổi phỏng vấn trực tuyến
        </h4>
        <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-5 font-light leading-relaxed">
          <li>Kiểm tra camera, micro và kết nối mạng trước giờ hẹn 10 phút.</li>
          <li>Chuẩn bị sẵn máy tính có cài đặt môi trường lập trình nếu tham gia vòng kỹ thuật (Live coding).</li>
          <li>Tìm hiểu kỹ về sản phẩm, định hướng công nghệ của công ty để có phần trao đổi hiệu quả.</li>
        </ul>
      </div>
    </div>
  );
};
