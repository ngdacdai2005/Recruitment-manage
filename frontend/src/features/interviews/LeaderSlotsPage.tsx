import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Calendar,
  Plus,
  Trash2,
  Info,
  AlertCircle,
  X,
} from 'lucide-react';
import { LeaderInterviewSlot, LeaderSlotSummary } from '@/types';
import { leaderSlotApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

const toIsoDate = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateVi = (isoDate: string) => {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatTime = (t: string) => (t ? t.slice(0, 5) : '');

export const LeaderSlotsPage: React.FC = () => {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canCreateSlot = hasPermission('leader_slot:create');
  const canDeleteSlot = hasAnyPermission(['leader_slot:delete', 'leader_slot:delete:any']);
  const today = new Date();
  const twoWeeksLater = new Date();
  twoWeeksLater.setDate(today.getDate() + 14);

  const minDate = toIsoDate(today);
  const maxDate = toIsoDate(twoWeeksLater);

  const [summary, setSummary] = useState<LeaderSlotSummary>({
    slots: [],
    totalSlots: 0,
    upcomingSlots: 0,
    daysWithSlots: 0,
  });
  const [loading, setLoading] = useState(true);
  const [slotDate, setSlotDate] = useState(minDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSlots = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    leaderSlotApi
      .getMySlots()
      .then((res) => {
        if (res) setSummary(res);
      })
      .catch((err) => {
        console.warn('Could not load leader slots:', err);
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchSlots(true);
  }, [fetchSlots]);

  useRealtimeEvent(
    ['SLOT_UPDATED', 'INTERVIEW_UPDATED', 'VISIBILITY_SYNC'],
    () => fetchSlots(false)
  );

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!slotDate || !startTime || !endTime) {
      setErrorMsg('Vui lòng chọn đầy đủ ngày, giờ bắt đầu và giờ kết thúc.');
      return;
    }
    if (startTime >= endTime) {
      setErrorMsg('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }
    setSubmitting(true);
    try {
      await leaderSlotApi.createSlot({
        slotDate,
        startTime,
        endTime,
      });
      fetchSlots();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể thêm khung giờ phỏng vấn.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async (slot: LeaderInterviewSlot) => {
    setErrorMsg(null);
    try {
      await leaderSlotApi.deleteSlot(slot.id);
      fetchSlots();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể xóa khung giờ.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Thời gian phỏng vấn</h1>
        <p className="text-xs text-slate-500 mt-1">
          Đăng ký các khung giờ bạn có thể phỏng vấn (trong 2 tuần tới)
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Tổng khung giờ</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{summary.totalSlots}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Sắp tới</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {summary.upcomingSlots}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Ngày có lịch</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {summary.daysWithSlots}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form Card */}
        {canCreateSlot && (
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Thêm khung giờ mới</h2>

          <form onSubmit={handleAddSlot} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700">
                Ngày <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                min={minDate}
                max={maxDate}
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">
                  Từ giờ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">
                  Đến giờ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Đang lưu...' : '+ Thêm khung giờ'}</span>
            </button>
          </form>

          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Lưu ý: HR sẽ chọn từ các khung giờ bạn đăng ký để tạo lịch phỏng vấn. Chỉ khung giờ
              trong 2 tuần tới mới hiển thị.
            </p>
          </div>
        </div>
        )}

        {/* Right Slots List Card */}
        <div className={`${canCreateSlot ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs min-h-[300px]`}>
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Đang tải khung giờ phỏng vấn...
            </div>
          ) : summary.slots.length === 0 ? (
            <div className="py-14 flex flex-col items-center justify-center text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Calendar className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">Chưa có khung giờ nào</p>
              <p className="text-xs text-slate-400">
                Đăng ký thời gian có thể phỏng vấn để HR tạo lịch
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Danh sách khung giờ đã đăng ký ({summary.slots.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {summary.slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold">
                        {formatDateVi(slot.slotDate)}
                      </div>
                      <div className="font-bold text-slate-900">
                        {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                      </div>
                      {slot.isBooked ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10.5px]">
                          Đã đặt lịch
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10.5px]">
                          Còn trống
                        </span>
                      )}
                    </div>

                    {canDeleteSlot && !slot.isBooked && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Xóa khung giờ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LeaderSlotsPage;
