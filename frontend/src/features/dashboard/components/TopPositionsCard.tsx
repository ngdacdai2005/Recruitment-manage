import React from 'react';
import { TopPositionItem } from '@/types';

interface TopPositionsCardProps {
  positions: TopPositionItem[];
}

const getRankBadge = (rank: number) => {
  switch (rank) {
    case 1:
      return (
        <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
          1
        </span>
      );
    case 2:
      return (
        <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
          2
        </span>
      );
    case 3:
      return (
        <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
          3
        </span>
      );
    default:
      return (
        <span className="w-6 h-6 text-slate-500 font-bold text-xs flex items-center justify-center shrink-0">
          {rank}
        </span>
      );
  }
};

export const TopPositionsCard: React.FC<TopPositionsCardProps> = ({ positions }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <h2 className="text-sm font-bold text-slate-900">Vị trí tuyển dụng nhiều nhất</h2>
      </div>

      {positions.length === 0 ? (
        <div className="flex-1 min-h-[210px] flex items-center justify-center text-xs text-slate-400">
          Chưa có dữ liệu vị trí tuyển dụng
        </div>
      ) : (
        <div className="divide-y divide-slate-100/80 pt-1">
          {positions.map((pos, idx) => (
            <div
              key={`${pos.name}-${idx}`}
              className="py-3 flex items-center justify-between gap-3"
              title={`${pos.requestCount} yêu cầu • ${pos.applicationCount} hồ sơ ứng tuyển`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {getRankBadge(idx + 1)}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">{pos.name}</div>
                  <div className="text-[10.5px] text-slate-400">
                    {pos.requestCount} yêu cầu • {pos.applicationCount} hồ sơ
                  </div>
                </div>
              </div>

              <span className="text-xs font-extrabold text-slate-800 tabular-nums shrink-0">
                {pos.totalCount}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TopPositionsCard;
