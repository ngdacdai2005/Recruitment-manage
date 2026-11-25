import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { notificationApi, NotificationItem } from '@/api';
import { Link } from 'react-router-dom';

const formatDateTime = (val?: string) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    notificationApi
      .getMyNotifications()
      .then((res) => setItems(res || []))
      .catch((err) => {
        console.warn('Could not load notifications:', err);
        setItems([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleMarkAsRead = async (id: number) => {
    try {
      await notificationApi.markAsRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      console.warn('Could not mark notification as read:', err);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Thông báo</h1>
        <p className="text-xs text-slate-500 mt-1">
          Theo dõi các thông báo về hồ sơ ứng viên, lịch phỏng vấn và hệ thống
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Đang tải thông báo...</div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-2 text-slate-400">
            <Bell className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-600">Chưa có thông báo nào</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-white' : 'bg-indigo-50/40'
              }`}
            >
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />}
                  <span className="font-bold text-slate-900">{n.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                    {n.type || 'SYSTEM'}
                  </span>
                </div>
                <p className="text-slate-600">{n.content}</p>
                <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.linkUrl && (
                  <Link
                    to={n.linkUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Mở</span>
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-semibold"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Đã đọc</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
