import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Bell, X } from 'lucide-react';
import { API_BASE_URL, getToken, tryRefreshAccessToken } from '../api/client';
import { notificationApi, NotificationItem } from '../api/notificationApi';
import { useAuth } from './AuthContext';

export type RealtimeEventType =
  | 'CONNECTED'
  | 'PING'
  | 'NOTIFICATION_CREATED'
  | 'NOTIFICATION_READ'
  | 'APPLICATION_UPDATED'
  | 'INTERVIEW_UPDATED'
  | 'SLOT_UPDATED'
  | 'JOB_UPDATED'
  | 'EMPLOYEE_UPDATED'
  | 'MASTER_DATA_UPDATED'
  | 'USER_UPDATED'
  | 'ROLE_PERMISSIONS_UPDATED'
  | 'FORCE_LOGOUT'
  | 'VISIBILITY_SYNC'
  | '*';

export interface RealtimeEventPayload {
  eventType: RealtimeEventType | string;
  entityId?: number | null;
  status?: string | null;
  message?: string | null;
  actorUserId?: number | null;
  timestamp?: string;
}

interface RealtimeToast {
  id: string;
  title: string;
  message: string;
}

type ListenerEntry = {
  types: Set<string>;
  callback: (event: RealtimeEventPayload) => void;
};

interface RealtimeContextType {
  isRealtimeConnected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  loadingNotifications: boolean;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  subscribe: (types: RealtimeEventType[], callback: (event: RealtimeEventPayload) => void) => () => void;
  emitLocalEvent: (event: RealtimeEventPayload) => void;
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isBackendOnline, logout, refreshCurrentUser } = useAuth();
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [toasts, setToasts] = useState<RealtimeToast[]>([]);

  const listenersRef = useRef<Set<ListenerEntry>>(new Set());
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  const refreshCurrentUserRef = useRef(refreshCurrentUser);
  refreshCurrentUserRef.current = refreshCurrentUser;

  const pushToast = useCallback((title: string, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ id, title, message }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dispatchToListeners = useCallback((event: RealtimeEventPayload) => {
    listenersRef.current.forEach((entry) => {
      if (entry.types.has('*') || entry.types.has(event.eventType)) {
        try {
          entry.callback(event);
        } catch (err) {
          console.warn('Realtime listener error:', err);
        }
      }
    });
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!currentUserRef.current?.id) {
      setNotifications([]);
      return;
    }
    try {
      const list = await notificationApi.getMyNotifications();
      setNotifications(Array.isArray(list) ? list : []);
    } catch {
      // ignore transient errors during silent sync
    }
  }, []);

  useEffect(() => {
    if (!currentUser?.id || !isBackendOnline) {
      setNotifications([]);
      setLoadingNotifications(false);
      return;
    }
    setLoadingNotifications(true);
    notificationApi
      .getMyNotifications()
      .then((list) => setNotifications(Array.isArray(list) ? list : []))
      .catch(() => setNotifications([]))
      .finally(() => setLoadingNotifications(false));
  }, [currentUser?.id, isBackendOnline]);

  // SSE Stream via authenticated fetch + ReadableStream
  useEffect(() => {
    if (!currentUser?.id || !isBackendOnline) {
      setIsRealtimeConnected(false);
      return;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let backoffMs = 1000;

    const scheduleReconnect = () => {
      if (cancelled) return;
      setIsRealtimeConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        backoffMs = Math.min(backoffMs * 2, 15000);
        void connectStream();
      }, backoffMs);
    };

    const handleIncomingEvent = (eventName: string, rawData: string) => {
      let parsed: RealtimeEventPayload;
      try {
        parsed = rawData ? JSON.parse(rawData) : { eventType: eventName };
      } catch {
        parsed = { eventType: eventName, message: rawData };
      }
      const eventType = parsed.eventType || eventName;
      parsed.eventType = eventType;

      if (eventType === 'PING') return;

      if (eventType === 'CONNECTED') {
        backoffMs = 1000;
        setIsRealtimeConnected(true);
        return;
      }

      if (eventType === 'FORCE_LOGOUT') {
        cancelled = true;
        setIsRealtimeConnected(false);
        logoutRef.current();
        if (parsed.message) {
          alert(parsed.message);
        }
        return;
      }

      if (eventType === 'ROLE_PERMISSIONS_UPDATED') {
        void refreshCurrentUserRef.current();
      }

      if (eventType === 'NOTIFICATION_CREATED' || eventType === 'NOTIFICATION_READ') {
        void refreshNotifications();
        if (eventType === 'NOTIFICATION_CREATED' && parsed.message) {
          pushToast('Thông báo mới', parsed.message);
        }
      } else if (
        parsed.message &&
        parsed.actorUserId &&
        currentUserRef.current?.id &&
        parsed.actorUserId !== currentUserRef.current.id
      ) {
        pushToast('Cập nhật hệ thống', parsed.message);
      }

      dispatchToListeners(parsed);
    };

    const connectStream = async (hasRetriedAuth = false) => {
      if (cancelled) return;
      const token = getToken();
      if (!token) {
        setIsRealtimeConnected(false);
        return;
      }

      const controller = new AbortController();
      activeController = controller;

      try {
        const res = await fetch(`${API_BASE_URL}/realtime/stream`, {
          method: 'GET',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
            'Cache-Control': 'no-cache',
          },
          signal: controller.signal,
        });

        if (res.status === 401 && !hasRetriedAuth) {
          const freshToken = await tryRefreshAccessToken();
          if (freshToken && !cancelled) {
            await connectStream(true);
            return;
          }
          setIsRealtimeConnected(false);
          return;
        }

        if (!res.ok || !res.body) {
          scheduleReconnect();
          return;
        }

        backoffMs = 1000;
        setIsRealtimeConnected(true);

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          buffer = buffer.replace(/\r\n/g, '\n');

          let boundaryIdx: number;
          while ((boundaryIdx = buffer.indexOf('\n\n')) !== -1) {
            const rawFrame = buffer.slice(0, boundaryIdx);
            buffer = buffer.slice(boundaryIdx + 2);

            if (!rawFrame.trim() || rawFrame.startsWith(':')) continue;

            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of rawFrame.split('\n')) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length > 0 || eventName !== 'message') {
              handleIncomingEvent(eventName, dataLines.join('\n'));
            }
          }
        }

        if (!cancelled) {
          scheduleReconnect();
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        scheduleReconnect();
      }
    };

    void connectStream();

    return () => {
      cancelled = true;
      setIsRealtimeConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (activeController) activeController.abort();
    };
  }, [currentUser?.id, isBackendOnline, dispatchToListeners, pushToast, refreshNotifications]);

  // Resync active screens when browser tab regains visibility/focus
  useEffect(() => {
    let lastSync = 0;
    const triggerVisibilitySync = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastSync < 2000) return;
      lastSync = now;
      if (currentUserRef.current?.id) {
        void refreshNotifications();
      }
      dispatchToListeners({
        eventType: 'VISIBILITY_SYNC',
        timestamp: new Date().toISOString(),
      });
    };

    document.addEventListener('visibilitychange', triggerVisibilitySync);
    window.addEventListener('focus', triggerVisibilitySync);
    return () => {
      document.removeEventListener('visibilitychange', triggerVisibilitySync);
      window.removeEventListener('focus', triggerVisibilitySync);
    };
  }, [dispatchToListeners, refreshNotifications]);

  const markAsRead = useCallback(async (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await notificationApi.markAsRead(id);
    } catch {
      void refreshNotifications();
    }
  }, [refreshNotifications]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationApi.markAllAsRead();
    } catch {
      void refreshNotifications();
    }
  }, [refreshNotifications]);

  const subscribe = useCallback(
    (types: RealtimeEventType[], callback: (event: RealtimeEventPayload) => void) => {
      const entry: ListenerEntry = {
        types: new Set(types),
        callback,
      };
      listenersRef.current.add(entry);
      return () => {
        listenersRef.current.delete(entry);
      };
    },
    []
  );

  const emitLocalEvent = useCallback(
    (event: RealtimeEventPayload) => {
      dispatchToListeners(event);
    },
    [dispatchToListeners]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  return (
    <RealtimeContext.Provider
      value={{
        isRealtimeConnected,
        notifications,
        unreadCount,
        loadingNotifications,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        subscribe,
        emitLocalEvent,
      }}
    >
      {children}

      {/* Floating Realtime Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none print:hidden px-4 sm:px-0">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto bg-slate-900/95 text-white rounded-2xl shadow-xl border border-slate-700/80 p-3.5 flex items-start gap-3 backdrop-blur-xs"
            >
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 text-xs">
                <p className="font-bold text-white leading-tight">{t.title}</p>
                <p className="text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="text-slate-400 hover:text-white p-0.5 shrink-0"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return ctx;
};

/**
 * Hook đăng ký lắng nghe các sự kiện realtime (SSE + visibility sync) với debounce chống giật/trùng API.
 */
export const useRealtimeEvent = (
  types: RealtimeEventType[],
  onEvent: (event: RealtimeEventPayload) => void,
  debounceMs = 250
) => {
  const { subscribe } = useRealtime();
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;
  const typesKey = types.join(',');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const typeList = typesKey.split(',') as RealtimeEventType[];

    const unsubscribe = subscribe(typeList, (event) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current(event);
      }, debounceMs);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [subscribe, typesKey, debounceMs]);
};
