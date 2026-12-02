import React from 'react';
import { Calendar, Clock, Video, MapPin, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TodayInterviewItem } from '@/types';

interface TodayInterviewsCardProps {
  interviews: TodayInterviewItem[];
  canViewInterviews: boolean;
}

const formatTime = (val?: string): string => {
  if (!val) return '--:--';
  const d = new Date(val);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  const timePart = val.split('T')[1];
  return timePart ? timePart.slice(0, 5) : '--:--';
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Hoàn thành
        </span>
      );
    case 'RESCHEDULED':
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          Đã đổi lịch
        </span>
      );
    default:
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
          Đã lên lịch
        </span>
      );
  }
};

export const TodayInterviewsCard: React.FC<TodayInterviewsCardProps> = ({
  interviews,
  canViewInterviews,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900">Phỏng vấn hôm nay</h2>
          {interviews.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {interviews.length}
            </span>
          )}
        </div>
        {canViewInterviews && (
          <Link
            to="/admin/interviews"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            Xem tất cả
          </Link>
        )}
      </div>

      {interviews.length === 0 ? (
        <div className="flex-1 min-h-[210px] flex flex-col items-center justify-center text-center py-8 px-4 space-y-2.5">
          <Calendar className="w-9 h-9 text-slate-300 stroke-[1.5]" />
          <p className="text-xs font-medium text-slate-400">Hôm nay không có lịch phỏng vấn</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 pt-1 max-h-[260px] overflow-y-auto">
          {interviews.map((inv) => {
            const content = (
              <div className="py-3 flex items-center justify-between gap-3 group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-800 text-xs font-extrabold flex items-center gap-1 shrink-0 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>{formatTime(inv.scheduledAt)}</span>
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                      {inv.candidateName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-1.5">
                      <span className="truncate">{inv.jobTitle || 'Phỏng vấn chuyên môn'}</span>
                      {inv.interviewerName && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="truncate text-slate-600 font-medium">
                            {inv.interviewerName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                    {inv.interviewType === 'ONLINE' ? (
                      <Video className="w-3 h-3 text-indigo-500" />
                    ) : (
                      <MapPin className="w-3 h-3 text-emerald-500" />
                    )}
                    {inv.interviewType === 'ONLINE' ? 'Online' : 'Offline'}
                  </span>
                  {getStatusBadge(inv.status)}
                  {canViewInterviews && (
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                  )}
                </div>
              </div>
            );

            return canViewInterviews ? (
              <Link key={inv.id} to={`/admin/interviews/${inv.id}`} className="block hover:bg-slate-50/70 rounded-xl px-2 -mx-2 transition-colors">
                {content}
              </Link>
            ) : (
              <div key={inv.id}>{content}</div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TodayInterviewsCard;
