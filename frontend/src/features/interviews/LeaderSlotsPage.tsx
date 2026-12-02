import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  BarChart3,
  Calendar,
  CalendarCog,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { LeaderWeekAvailability, WeeklyScheduleDay } from '@/types';
import { leaderSlotApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

const DAY_LABELS: Record<number, { short: string; full: string }> = {
  1: { short: 'THỨ 2', full: 'Thứ 2' },
  2: { short: 'THỨ 3', full: 'Thứ 3' },
  3: { short: 'THỨ 4', full: 'Thứ 4' },
  4: { short: 'THỨ 5', full: 'Thứ 5' },
  5: { short: 'THỨ 6', full: 'Thứ 6' },
  6: { short: 'THỨ 7', full: 'Thứ 7' },
  7: { short: 'CHỦ NHẬT', full: 'Chủ nhật' },
};

const toIsoDate = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getMondayOfWeek = (d: Date): Date => {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
};

const addDaysIso = (isoDate: string, days: number): string => {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
};

const formatWeekRangeLabel = (weekStartIso: string, weekEndIso: string): string => {
  if (!weekStartIso || !weekEndIso) return '';
  const [, sm, sd] = weekStartIso.split('-');
  const [ey, em, ed] = weekEndIso.split('-');
  if (sm === em) {
    return `${sd} - ${ed} tháng ${Number(em)}, ${ey}`;
  }
  return `${sd}/${sm} - ${ed}/${em}/${ey}`;
};

const formatTime = (t?: string | null) => (t ? t.slice(0, 5) : '');

const addMinutesToTime = (timeStr: string, minutes: number): string => {
  const [h, m] = timeStr.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  const nh = String(Math.floor(total / 60)).padStart(2, '0');
  const nm = String(total % 60).padStart(2, '0');
  return `${nh}:${nm}`;
};

const buildDefaultWeeklyTemplate = (): WeeklyScheduleDay[] =>
  [1, 2, 3, 4, 5, 6, 7].map((dow) => ({
    dayOfWeek: dow,
    enabled: dow <= 5,
    blocks: dow <= 5 ? [{ startTime: '09:00', endTime: '11:30' }] : [],
  }));

export const LeaderSlotsPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission, hasAnyPermission } = useAuth();
  const canCreateSlot = hasPermission('leader_slot:create');
  const canDeleteSlot = hasAnyPermission(['leader_slot:delete', 'leader_slot:delete:any']);

  const todayIso = toIsoDate(new Date());
  const [weekStart, setWeekStart] = useState<string>(() => toIsoDate(getMondayOfWeek(new Date())));

  const [availability, setAvailability] = useState<LeaderWeekAvailability | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Right Panel Form (Add extra availability OR report Busy)
  const formPanelRef = useRef<HTMLDivElement | null>(null);
  const [exceptionMode, setExceptionMode] = useState<'AVAILABLE' | 'BUSY'>('AVAILABLE');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [isFullDay, setIsFullDay] = useState(false);
  const [reason, setReason] = useState('');
  const [suggestedDuration, setSuggestedDuration] = useState<number | null>(60);
  const [submitting, setSubmitting] = useState(false);

  // Weekly Recurring Schedule Modal
  const [weeklyModalOpen, setWeeklyModalOpen] = useState(false);
  const [weeklyDraft, setWeeklyDraft] = useState<WeeklyScheduleDay[]>(buildDefaultWeeklyTemplate);
  const [savingWeekly, setSavingWeekly] = useState(false);

  const notifySuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const fetchWeek = useCallback(
    (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      leaderSlotApi
        .getMyWeekAvailability(weekStart)
        .then((res) => {
          if (res) {
            setAvailability(res);
          }
        })
        .catch((err: any) => {
          setErrorMsg(err?.message || 'Không thể tải lịch rảnh trong tuần.');
        })
        .finally(() => {
          if (showSpinner) setLoading(false);
        });
    },
    [weekStart]
  );

  useEffect(() => {
    fetchWeek(true);
  }, [fetchWeek]);

  useRealtimeEvent(['SLOT_UPDATED', 'INTERVIEW_UPDATED', 'VISIBILITY_SYNC'], () => {
    fetchWeek(false);
  });

  const handleApplyDuration = (mins: number) => {
    setSuggestedDuration(mins);
    setEndTime(addMinutesToTime(startTime, mins));
  };

  const handleSelectDayForForm = (date: string, mode: 'AVAILABLE' | 'BUSY' = 'AVAILABLE') => {
    setExceptionMode(mode);
    setSelectedDate(date < todayIso ? todayIso : date);
    setIsFullDay(false);
    formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleQuickBusyFromSlot = (date: string, st: string, et: string) => {
    setExceptionMode('BUSY');
    setSelectedDate(date < todayIso ? todayIso : date);
    setIsFullDay(false);
    setStartTime(formatTime(st));
    setEndTime(formatTime(et));
    setReason('Bận / có lịch họp');
    formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSubmitException = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedDate) {
      setErrorMsg('Vui lòng chọn ngày.');
      return;
    }
    if (exceptionMode === 'AVAILABLE' || !isFullDay) {
      if (!startTime || !endTime || startTime >= endTime) {
        setErrorMsg('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await leaderSlotApi.createException({
        exceptionDate: selectedDate,
        exceptionType: exceptionMode,
        isFullDay: exceptionMode === 'BUSY' ? isFullDay : false,
        startTime: exceptionMode === 'BUSY' && isFullDay ? undefined : startTime,
        endTime: exceptionMode === 'BUSY' && isFullDay ? undefined : endTime,
        reason: reason.trim() || undefined,
      });
      setReason('');
      fetchWeek(false);
      notifySuccess(
        exceptionMode === 'BUSY'
          ? 'Đã ghi nhận lịch bận / nghỉ vào lịch tuần'
          : 'Đã bổ sung khung giờ rảnh thành công'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu thay đổi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteException = async (id: number) => {
    setErrorMsg(null);
    try {
      await leaderSlotApi.deleteException(id);
      fetchWeek(false);
      notifySuccess('Đã xóa ngoại lệ khỏi lịch');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể xóa khung giờ.');
    }
  };

  // Weekly Modal Handlers
  const openWeeklyModal = () => {
    const existing = availability?.weeklySchedules;
    if (existing && existing.length === 7) {
      setWeeklyDraft(
        existing.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          enabled: d.enabled,
          blocks:
            d.blocks && d.blocks.length > 0
              ? d.blocks.map((b) => ({
                  id: b.id,
                  startTime: formatTime(b.startTime),
                  endTime: formatTime(b.endTime),
                }))
              : [],
        }))
      );
    } else {
      setWeeklyDraft(buildDefaultWeeklyTemplate());
    }
    setWeeklyModalOpen(true);
  };

  const applyOfficePreset = () => {
    setWeeklyDraft(
      [1, 2, 3, 4, 5, 6, 7].map((dow) => ({
        dayOfWeek: dow,
        enabled: dow <= 5,
        blocks:
          dow <= 5
            ? [
                { startTime: '09:00', endTime: '11:30' },
                { startTime: '14:00', endTime: '17:00' },
              ]
            : [],
      }))
    );
  };

  const toggleDayEnabled = (dow: number) => {
    setWeeklyDraft((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dow) return d;
        const nextEnabled = !d.enabled;
        return {
          ...d,
          enabled: nextEnabled,
          blocks:
            nextEnabled && d.blocks.length === 0
              ? [{ startTime: '09:00', endTime: '11:30' }]
              : d.blocks,
        };
      })
    );
  };

  const addDayBlock = (dow: number) => {
    setWeeklyDraft((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dow) return d;
        const last = d.blocks[d.blocks.length - 1];
        const nextStart = last && last.endTime < '16:00' ? '14:00' : '09:00';
        const nextEnd = nextStart === '14:00' ? '17:00' : '11:30';
        return {
          ...d,
          enabled: true,
          blocks: [...d.blocks, { startTime: nextStart, endTime: nextEnd }],
        };
      })
    );
  };

  const updateDayBlock = (
    dow: number,
    index: number,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setWeeklyDraft((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dow) return d;
        const nextBlocks = d.blocks.map((b, idx) =>
          idx === index ? { ...b, [field]: value } : b
        );
        return { ...d, blocks: nextBlocks };
      })
    );
  };

  const removeDayBlock = (dow: number, index: number) => {
    setWeeklyDraft((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dow) return d;
        const nextBlocks = d.blocks.filter((_, idx) => idx !== index);
        return {
          ...d,
          enabled: nextBlocks.length > 0 ? d.enabled : false,
          blocks: nextBlocks,
        };
      })
    );
  };

  const handleSaveWeeklySchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingWeekly(true);
    try {
      await leaderSlotApi.saveWeeklySchedule(weeklyDraft);
      setWeeklyModalOpen(false);
      fetchWeek(false);
      notifySuccess('Đã lưu lịch làm việc mặc định hàng tuần. Mọi tuần sau sẽ tự áp dụng!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu lịch làm việc mặc định.');
    } finally {
      setSavingWeekly(false);
    }
  };

  const weekRangeLabel = useMemo(
    () =>
      availability
        ? formatWeekRangeLabel(availability.weekStart, availability.weekEnd)
        : formatWeekRangeLabel(weekStart, addDaysIso(weekStart, 6)),
    [availability, weekStart]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            <span className="w-5 h-[2px] bg-indigo-500 inline-block" />
            <span>INTERVIEW AVAILABILITY</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mt-1">Thời gian rảnh của bạn</h1>
          <p className="text-xs text-slate-500 mt-1">
            Thiết lập lịch làm việc mặc định theo tuần hoặc tạo ngoại lệ bận/bổ sung. HR sẽ xếp lịch trong các khoảng trống thực tế này.
          </p>
        </div>

        {canCreateSlot && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openWeeklyModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-2xs transition-colors"
            >
              <CalendarCog className="w-4 h-4 text-indigo-600" />
              <span>Lịch mặc định tuần</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectDayForForm(todayIso, 'AVAILABLE')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm khung giờ</span>
            </button>
          </div>
        )}
      </div>

      {/* Onboarding hint if weekly template is not set yet */}
      {!loading && availability && !availability.hasWeeklyScheduleConfigured && canCreateSlot && (
        <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-indigo-900">
            <CalendarCog className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Bạn chưa thiết lập Lịch làm việc mặc định hàng tuần</p>
              <p className="text-indigo-700/80 mt-0.5">
                Chỉ cần thiết lập 1 lần (Thứ 2 – Chủ nhật), hệ thống sẽ tự áp dụng cho mọi tuần tiếp theo mà không cần nhập lại từng ngày.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openWeeklyModal}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shrink-0 self-start sm:self-auto"
          >
            Thiết lập ngay
          </button>
        </div>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tổng thời lượng</div>
            <div className="text-2xl font-black text-slate-900 mt-1.5">
              {availability?.totalHours ?? 0} giờ
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Trong tuần này</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Khung giờ còn trống</div>
            <div className="text-2xl font-black text-slate-900 mt-1.5">
              {availability?.availableSlotCount ?? 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">HR có thể lựa chọn</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Đã có lịch hẹn</div>
            <div className="text-2xl font-black text-slate-900 mt-1.5">
              {availability?.bookedInterviewCount ?? 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Đã được xác nhận</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tỷ lệ sử dụng</div>
            <div className="text-2xl font-black text-slate-900 mt-1.5">
              {availability?.utilizationPercent ?? 0}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Khung giờ đã được đặt</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Weekly Calendar Grid */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Lịch rảnh trong tuần</h2>
              <p className="text-xs text-slate-400 mt-0.5">{weekRangeLabel}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                Còn trống
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Đã xếp lịch
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                Bận / Nghỉ
              </span>

              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() => setWeekStart((prev) => addDaysIso(prev, -7))}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  title="Tuần trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart(toIsoDate(getMondayOfWeek(new Date())))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart((prev) => addDaysIso(prev, 7))}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  title="Tuần sau"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400">
              Đang tải lịch rảnh trong tuần...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {(availability?.days || []).map((day) => {
                const dayNum = Number(day.date.split('-')[2]);
                const isPast = day.date < todayIso;
                const label = DAY_LABELS[day.dayOfWeek] || { short: '', full: '' };
                const busyExceptions = day.exceptions.filter((ex) => ex.exceptionType === 'BUSY');

                return (
                  <div
                    key={day.date}
                    className={`rounded-2xl border p-2.5 flex flex-col min-h-[290px] transition-colors ${
                      day.isToday
                        ? 'border-indigo-300 bg-indigo-50/20'
                        : 'border-slate-100 bg-slate-50/40'
                    }`}
                  >
                    {/* Day Header */}
                    <div
                      className={`pb-2.5 mb-2.5 border-b text-center space-y-1 ${
                        day.isToday ? 'border-indigo-200' : 'border-slate-100'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-bold tracking-wider ${
                          day.isToday ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      >
                        {label.short}
                      </div>
                      <div className="flex justify-center">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold ${
                            day.isToday
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-slate-800'
                          }`}
                        >
                          {dayNum}
                        </span>
                      </div>
                    </div>

                    {/* Day Body */}
                    <div className="flex-1 space-y-2">
                      {/* Available Open Windows */}
                      {day.availableSlots.map((slot, idx) => (
                        <div
                          key={`open-${idx}`}
                          className="group relative p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-200/70 text-[11px] space-y-1"
                        >
                          <div className="font-extrabold text-indigo-900 leading-tight tabular-nums">
                            {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                            <span>{slot.source === 'EXTRA' ? 'Giờ bổ sung' : 'HR có thể đặt'}</span>
                          </div>

                          {!isPast && (canCreateSlot || canDeleteSlot) && (
                            <div className="flex items-center gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {canCreateSlot && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickBusyFromSlot(day.date, slot.startTime, slot.endTime)
                                  }
                                  title="Báo bận khoảng giờ này"
                                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9.5px] font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 inline-flex items-center gap-0.5"
                                >
                                  <Ban className="w-2.5 h-2.5" />
                                  <span>Báo bận</span>
                                </button>
                              )}
                              {canDeleteSlot && slot.exceptionId && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteException(slot.exceptionId!)}
                                  title="Xóa khung giờ bổ sung"
                                  className="p-0.5 rounded bg-white border border-slate-200 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Booked Interviews */}
                      {day.bookedInterviews.map((inv) => (
                        <button
                          key={`inv-${inv.interviewId}`}
                          type="button"
                          onClick={() => navigate(`/admin/interviews/${inv.interviewId}`)}
                          className="w-full text-left p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-200/80 text-[11px] space-y-0.5 transition-colors"
                        >
                          <div className="font-extrabold text-emerald-800 leading-tight tabular-nums">
                            {formatTime(inv.startTime)} - {formatTime(inv.endTime)}
                          </div>
                          <div className="font-bold text-slate-900 truncate text-[11px]">
                            {inv.candidateName}
                          </div>
                          {inv.jobTitle && (
                            <div className="text-[10px] text-slate-500 truncate">
                              {inv.jobTitle}
                            </div>
                          )}
                        </button>
                      ))}

                      {/* Busy Exceptions */}
                      {busyExceptions.map((ex) => (
                        <div
                          key={`busy-${ex.id}`}
                          className="group relative p-2 rounded-xl bg-rose-50/70 border border-rose-200/70 text-[10.5px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-rose-700">
                              {ex.isFullDay
                                ? 'Bận cả ngày'
                                : `${formatTime(ex.startTime)} - ${formatTime(ex.endTime)}`}
                            </span>
                            {canDeleteSlot && (
                              <button
                                type="button"
                                onClick={() => handleDeleteException(ex.id)}
                                title="Xóa lịch bận"
                                className="text-rose-400 hover:text-rose-700"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-rose-600/80 truncate">
                            {ex.reason || 'Ngoại lệ bận / nghỉ'}
                          </div>
                        </div>
                      ))}

                      {/* Empty Add Trigger */}
                      {!isPast && canCreateSlot && (
                        <button
                          type="button"
                          onClick={() => handleSelectDayForForm(day.date, 'AVAILABLE')}
                          className="w-full py-2.5 px-2 rounded-xl border border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-400 hover:text-indigo-600 text-[10.5px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Thêm lịch rảnh</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Quick Exception / Slot Form */}
        {canCreateSlot && (
          <div
            ref={formPanelRef}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  exceptionMode === 'AVAILABLE'
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {exceptionMode === 'AVAILABLE' ? (
                  <Plus className="w-4 h-4" />
                ) : (
                  <Ban className="w-4 h-4" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {exceptionMode === 'AVAILABLE' ? 'Thêm khung giờ rảnh' : 'Báo bận / Nghỉ đột xuất'}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {exceptionMode === 'AVAILABLE'
                    ? 'Bổ sung khung giờ ngoài lịch mặc định'
                    : 'Cắt bỏ khoảng giờ bận khỏi lịch mặc định'}
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 text-xs font-bold">
              <button
                type="button"
                onClick={() => setExceptionMode('AVAILABLE')}
                className={`py-2 rounded-lg transition-all ${
                  exceptionMode === 'AVAILABLE'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                + Thêm giờ rảnh
              </button>
              <button
                type="button"
                onClick={() => setExceptionMode('BUSY')}
                className={`py-2 rounded-lg transition-all ${
                  exceptionMode === 'BUSY'
                    ? 'bg-white text-rose-700 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Báo bận / Nghỉ
              </button>
            </div>

            <form onSubmit={handleSubmitException} className="space-y-3.5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">
                  Ngày áp dụng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={todayIso}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {exceptionMode === 'BUSY' && (
                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-rose-50/50 border border-rose-200/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isFullDay}
                    onChange={(e) => setIsFullDay(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span className="font-semibold text-rose-800">
                    Nghỉ / bận cả ngày (khóa toàn bộ ngày này)
                  </span>
                </label>
              )}

              {(exceptionMode === 'AVAILABLE' || !isFullDay) && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-700">
                      Từ giờ <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStartTime(val);
                        if (suggestedDuration && exceptionMode === 'AVAILABLE') {
                          setEndTime(addMinutesToTime(val, suggestedDuration));
                        }
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                      onChange={(e) => {
                        setSuggestedDuration(null);
                        setEndTime(e.target.value);
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {exceptionMode === 'AVAILABLE' ? (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-500">
                    Thời lượng gợi ý
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[30, 60, 90].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleApplyDuration(mins)}
                        className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                          suggestedDuration === mins
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {mins} phút
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">Lý do (tùy chọn)</label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="VD: Họp sprint, Nghỉ phép, Đi công tác..."
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 px-4 rounded-xl text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-colors disabled:opacity-50 ${
                  exceptionMode === 'AVAILABLE'
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {exceptionMode === 'AVAILABLE' ? (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>{submitting ? 'Đang lưu...' : 'Thêm vào lịch rảnh'}</span>
                  </>
                ) : (
                  <>
                    <Ban className="w-4 h-4" />
                    <span>{submitting ? 'Đang lưu...' : 'Xác nhận báo bận'}</span>
                  </>
                )}
              </button>
            </form>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                HR có thể đặt lịch vào các khung giờ còn trống. Hệ thống tự động loại bỏ các khoảng báo bận và lịch phỏng vấn đã xác nhận.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: Thiết lập Lịch làm việc mặc định hàng tuần (Recurring Availability) */}
      {weeklyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveWeeklySchedule}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Lịch làm việc mặc định hàng tuần
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thiết lập một lần — tự động áp dụng cho tất cả các tuần tiếp theo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeeklyModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2">
                <span className="text-[11px] text-slate-500">
                  Bật các ngày bạn có thể phỏng vấn và thêm một hoặc nhiều khung giờ mỗi ngày.
                </span>
                <button
                  type="button"
                  onClick={applyOfficePreset}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] shrink-0"
                >
                  Mẫu T2–T6 chuẩn
                </button>
              </div>

              {weeklyDraft.map((day) => {
                const label = DAY_LABELS[day.dayOfWeek];
                return (
                  <div
                    key={day.dayOfWeek}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      day.enabled
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50/70 border-slate-100'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <label className="flex items-center gap-2.5 min-w-[130px] pt-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={day.enabled}
                          onChange={() => toggleDayEnabled(day.dayOfWeek)}
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span
                          className={`font-bold ${
                            day.enabled ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {label.full}
                        </span>
                      </label>

                      {!day.enabled ? (
                        <div className="flex-1 pt-1.5 text-slate-400 italic">Không làm việc</div>
                      ) : (
                        <div className="flex-1 space-y-2">
                          {day.blocks.map((block, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="time"
                                required
                                value={block.startTime}
                                onChange={(e) =>
                                  updateDayBlock(day.dayOfWeek, idx, 'startTime', e.target.value)
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <span className="text-slate-400">–</span>
                              <input
                                type="time"
                                required
                                value={block.endTime}
                                onChange={(e) =>
                                  updateDayBlock(day.dayOfWeek, idx, 'endTime', e.target.value)
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => removeDayBlock(day.dayOfWeek, idx)}
                                title="Xóa khung giờ"
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() => addDayBlock(day.dayOfWeek)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 pt-0.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm khung giờ</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setWeeklyModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingWeekly}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
              >
                {savingWeekly ? 'Đang lưu...' : 'Lưu lịch mặc định'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default LeaderSlotsPage;
