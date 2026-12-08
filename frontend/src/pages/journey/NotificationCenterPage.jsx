import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';

export function NotificationCenterPage() {
  const { notifications, unreadCount, markRead, markAllRead } = useSocket();
  const [filter, setFilter] = useState('ALL');
  const navigate = useNavigate();

  const filtered = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'JOURNEY') {
      return ['TRAIN_DELAY', 'PLATFORM_UPDATE', 'CONNECTION_ALERT', 'INTERRUPTION', 'BOARDING_VERIFIED'].includes(
        n.type
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Notification Center</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time bookings, waitlist promotions, train delay alerts, and interruption notices ({unreadCount} unread).
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" onClick={markAllRead} className="btn-secondary text-xs self-start">
            <CheckCheck className="h-4 w-4 text-royal-600" />
            Mark All Read
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', 'UNREAD', 'JOURNEY'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
              filter === f
                ? 'border-royal-600 bg-royal-600 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="card-surface divide-y divide-slate-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            <Bell className="h-9 w-9 text-slate-400 mx-auto mb-2" />
            No notifications in this category.
          </div>
        ) : (
          filtered.map((n) => (
            <button
              key={n._id}
              type="button"
              onClick={() => {
                if (!n.isRead) markRead(n._id);
                if (n.actionUrl) navigate(n.actionUrl);
              }}
              className={`w-full text-left p-5 hover:bg-slate-50 transition flex items-start justify-between gap-4 ${
                !n.isRead ? 'bg-royal-50/40' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-navy-900 px-2 py-0.5 text-[10px] font-bold text-white">
                    {n.type}
                  </span>
                  <p className="text-sm font-bold text-navy-900">{n.title}</p>
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.isRead && (
                <span className="h-2.5 w-2.5 rounded-full bg-royal-600 shrink-0 mt-1.5" />
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
