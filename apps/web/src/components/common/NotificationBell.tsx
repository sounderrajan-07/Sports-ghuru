import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, Inbox } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { BottomSheet } from '../ui/BottomSheet.js';
import { useToast } from '../../context/ToastContext.js';

export const NotificationBell: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setNotifications(res.data.data?.notifications || []);
        setUnreadCount(Number(res.data.data?.unreadCount || 0));
      }
    } catch {
      // silent background check
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadNotifications();
    }, 45000);
    return () => clearInterval(timer);
  }, [isAuthenticated]);

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      toast.error('Could not update notification');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          loadNotifications();
        }}
        aria-label="Notifications"
        title="Notifications"
        className="relative touch-target flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800 transition-colors"
      >
        <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-xs font-black flex items-center justify-center shadow tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <BottomSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        subtitle={
          isAuthenticated
            ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
            : 'Sign in to receive match, team & trial alerts'
        }
        footer={
          isAuthenticated ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={unreadCount === 0}
                onClick={markAllRead}
                className="touch-target px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <CheckCheck className="w-4 h-4 text-emerald-400" /> Mark All Read
              </button>
              <Link
                to="/notifications"
                onClick={() => setOpen(false)}
                className="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black inline-flex items-center gap-1.5"
              >
                Open Notification Center
              </Link>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="touch-target w-full flex items-center justify-center rounded-xl bg-blue-600 text-white text-xs font-black"
            >
              Log In to View Notifications
            </Link>
          )
        }
      >
        {!isAuthenticated ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Log in to track live match invites, lineup locks, tournament updates, and trial responses.
          </div>
        ) : loading && notifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="py-8 flex flex-col items-center text-center text-xs text-slate-400">
            <Inbox className="w-8 h-8 text-slate-600 mb-2" />
            <div className="font-bold text-slate-200">No notifications yet</div>
            <p className="mt-1">Match reminders, team selections, and trial updates will appear here.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.slice(0, 12).map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.isRead) markRead(n.id);
                }}
                className={`p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  n.isRead
                    ? 'bg-slate-950/60 border-slate-800/80 text-slate-300'
                    : 'bg-blue-950/30 border-blue-500/40 text-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-black">{n.title}</div>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 mt-1" />}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                <div className="flex items-center justify-between gap-2 mt-2 text-xs text-slate-500">
                  <span>{new Date(n.createdAt).toLocaleString()}</span>
                  {n.actionUrl && (
                    <Link
                      to={n.actionUrl}
                      onClick={() => setOpen(false)}
                      className="text-cyan-400 font-bold inline-flex items-center gap-1 hover:underline"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </BottomSheet>
    </>
  );
};
