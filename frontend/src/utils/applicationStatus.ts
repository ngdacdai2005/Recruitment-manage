import { ApplicationStatus } from '@/types';
import { API_BASE_URL } from '@/api/client';

export interface StatusMeta {
  label: string;
  badgeClass: string;
  isInProgress: boolean;
}

const STATUS_META_MAP: Record<ApplicationStatus, StatusMeta> = {
  APPLIED: {
    label: 'Đã tiếp nhận hồ sơ',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    isInProgress: true,
  },
  SCREENING: {
    label: 'Đang sàng lọc CV',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    isInProgress: true,
  },
  SENT_TO_LEADER: {
    label: 'Leader đang thẩm định CV',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    isInProgress: true,
  },
  ASSESSMENT: {
    label: 'Đánh giá năng lực',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    isInProgress: true,
  },
  PENDING_SCHEDULE: {
    label: 'Đã đạt CV • Chờ xếp lịch PV',
    badgeClass: 'bg-sky-50 text-sky-800 border border-sky-200',
    isInProgress: true,
  },
  INTERVIEW: {
    label: 'Vòng phỏng vấn',
    badgeClass: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
    isInProgress: true,
  },
  INTERVIEW_SCHEDULED: {
    label: 'Đã lên lịch phỏng vấn',
    badgeClass: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
    isInProgress: true,
  },
  INTERVIEW_PASSED: {
    label: 'Đạt phỏng vấn',
    badgeClass: 'bg-violet-50 text-violet-800 border border-violet-200',
    isInProgress: true,
  },
  OFFER: {
    label: 'Đã gửi thư mời nhận việc (Offer)',
    badgeClass: 'bg-purple-50 text-purple-800 border border-purple-200',
    isInProgress: true,
  },
  HIRED: {
    label: 'Trúng tuyển 🎉',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    isInProgress: false,
  },
  REJECTED: {
    label: 'Chưa phù hợp',
    badgeClass: 'bg-rose-100 text-rose-800 border border-rose-200',
    isInProgress: false,
  },
  WITHDRAWN: {
    label: 'Đã rút hồ sơ',
    badgeClass: 'bg-slate-200 text-slate-600 border border-slate-300',
    isInProgress: false,
  },
};

export function getApplicationStatusMeta(status?: ApplicationStatus | string): StatusMeta {
  if (!status) {
    return STATUS_META_MAP.APPLIED;
  }
  return (
    STATUS_META_MAP[status as ApplicationStatus] || {
      label: status,
      badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
      isInProgress: false,
    }
  );
}

export function normalizeCanonicalStatus(status: ApplicationStatus): ApplicationStatus {
  if (status === 'SCREENING' || status === 'ASSESSMENT') return 'SENT_TO_LEADER';
  if (status === 'INTERVIEW') return 'INTERVIEW_SCHEDULED';
  return status;
}

export function resolveFileUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  if (API_BASE_URL.startsWith('http')) {
    try {
      const origin = new URL(API_BASE_URL).origin;
      return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
    } catch {
      return url;
    }
  }
  return url;
}

export function formatViDateTime(val?: string): string {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function formatViDate(val?: string): string {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
}

export function formatSalaryRange(
  salaryMin?: number | null,
  salaryMax?: number | null,
  isNegotiable?: boolean | null,
  suffix = 'triệu'
): string {
  if (isNegotiable || (!salaryMin && !salaryMax)) return 'Thỏa thuận';
  if (salaryMin && salaryMax) {
    return `${Math.round(salaryMin / 1000000)} - ${Math.round(salaryMax / 1000000)} ${suffix}`;
  }
  if (salaryMin) return `Từ ${Math.round(salaryMin / 1000000)} ${suffix}`;
  return `Đến ${Math.round((salaryMax || 0) / 1000000)} ${suffix}`;
}
