import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { notificationsApi } from '../api/endpoints';

const SocketContext = createContext(null);
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await notificationsApi.list();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent fail
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      return undefined;
    }
    const s = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => c + 1);
      pushToast({
        title: notif.title,
        message: notif.message,
        variant: notif.type === 'WAITLIST_PROMOTED' || notif.type === 'BOARDING_VERIFIED' ? 'success' : 'info',
      });
    });

    s.on('trainDelayAlert', (alert) => {
      pushToast({
        title: `Delay Alert: Train ${alert.trainNumber}`,
        message: alert.message,
        variant: 'error',
      });
    });

    s.on('journeyInterruption', (item) => {
      pushToast({
        title: `Disruption: ${item.trainNumber}`,
        message: item.reason,
        variant: 'error',
      });
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [token, pushToast]);

  const markRead = async (id) => {
    await notificationsApi.markRead(id);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await notificationsApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        toasts,
        pushToast,
        fetchNotifications,
        markRead,
        markAllRead,
      }}
    >
      {children}
      {/* Live Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border p-3.5 shadow-elevated backdrop-blur-md transition-all ${
              t.variant === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950'
                : t.variant === 'error'
                ? 'border-rose-200 bg-rose-50/95 text-rose-950'
                : 'border-royal-200 bg-white/95 text-navy-900'
            }`}
          >
            <p className="text-sm font-bold">{t.title}</p>
            <p className="text-xs opacity-90 mt-0.5">{t.message}</p>
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
