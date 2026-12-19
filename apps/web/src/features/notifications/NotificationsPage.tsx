import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.js';
import { useToast } from '../../context/ToastContext.js';

export const NotificationsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const fetchList = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setNotifications(res.data.data?.notifications || []);
        setUnreadCount(Number(res.data.data?.unreadCount || 0));
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, [isAuthenticated]);

  const markOneRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      toast.error('Failed to mark notification read');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked read');
    } catch {
      toast.error('Unable to mark notifications read');
    }
  };

  const visible = filter === 'UNREAD' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-safe-nav">
      <PageHeader
        kicker="SPORTS GHURU ALERTS"
        kickerIcon={<Bell className="w-4 h-4" />}
        title="Notification Center"
        subtitle="Stay updated on live match starts, lineup confirmations, team invites, trial slots, and course admissions."
        actions={
          isAuthenticated && unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="touch-target px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" /> Mark All Read ({unreadCount})
            </button>
          ) : null
        }
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        {!isAuthenticated ? (
          <EmptyState
            title="Log In to View Notifications"
            description="Sign in with your Sports Ghuru account to view role-based alerts and reminders."
            action={
              <Link to="/login" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black">
                Log In
              </Link>
            }
          />
        ) : (
          <>
            <div className="flex items-center gap-2">
              {(['ALL', 'UNREAD'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`touch-target px-4 py-2 rounded-xl text-xs font-black border ${
                    filter === tab
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-brand-card text-slate-300 border-slate-800'
                  }`}
                >
                  {tab === 'ALL' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
                </button>
              ))}
            </div>

            {loading ? (
              <LoadingState label="Loading notifications..." />
            ) : error ? (
              <ErrorState message={error} onRetry={fetchList} />
            ) : visible.length === 0 ? (
              <EmptyState
                title={filter === 'UNREAD' ? 'All Caught Up!' : 'No Notifications Yet'}
                description={
                  filter === 'UNREAD'
                    ? 'You have zero unread notifications.'
                    : 'Updates about matches, lineups, trials, and tournaments will appear here.'
                }
              />
            ) : (
              <div className="space-y-2.5">
                {visible.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      n.isRead
                        ? 'bg-brand-card border-slate-800 text-slate-300'
                        : 'bg-brand-navy border-blue-500/50 text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-xs font-black uppercase text-cyan-300">
                            {n.category || 'ALERT'}
                          </span>
                          <span className="text-xs sm:text-sm font-black text-white">{n.title}</span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{n.message}</p>
                        <div className="text-xs text-slate-500 mt-2">
                          {new Date(n.createdAt).toLocaleString()}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markOneRead(n.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold"
                          >
                            Mark Read
                          </button>
                        )}
                        {n.actionUrl && (
                          <Link
                            to={n.actionUrl}
                            className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-cyan-300 border border-blue-500/35 text-xs font-bold inline-flex items-center gap-1"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
