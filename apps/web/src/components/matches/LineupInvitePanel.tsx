import React, { useEffect, useState } from 'react';
import {
  canResendInvite,
  formatInviteCountSummary,
  humanInviteRole,
  humanInviteStatus,
  type InviteTargetType,
} from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { Bell, RefreshCw, UserPlus, XCircle } from 'lucide-react';

interface LineupInvitePanelProps {
  targetType: InviteTargetType;
  targetId: string | null | undefined;
  expectedCount?: number;
  refreshToken?: number;
  onOpenInvite: () => void;
}

export const LineupInvitePanel: React.FC<LineupInvitePanelProps> = ({
  targetType,
  targetId,
  expectedCount = 11,
  refreshToken = 0,
  onOpenInvite,
}) => {
  const [invites, setInvites] = useState<any[]>([]);
  const [summary, setSummary] = useState({ total: 0, accepted: 0, pending: 0 });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [loadErr, setLoadErr] = useState('');

  const load = async () => {
    if (!targetId) return;
    setLoading(true);
    setLoadErr('');
    try {
      const res = await api.get(`/invites?targetType=${targetType}&targetId=${encodeURIComponent(targetId)}`);
      if (res.data?.success) {
        setInvites(res.data.data.invites || []);
        setSummary(res.data.data.summary || { total: 0, accepted: 0, pending: 0 });
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) {
        setLoadErr('Sign in as organiser or captain to view pending invites.');
      } else if (status === 403) {
        setLoadErr('Only the organiser, scorer, or captain can view invites.');
      } else {
        setLoadErr(err?.response?.data?.error?.message || 'Could not load invites right now.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [targetId, targetType, refreshToken]);

  const handleResend = async (id: string) => {
    setMsg('');
    try {
      const res = await api.post(`/invites/${id}/resend`);
      if (res.data?.success && res.data.data?.messages?.whatsappUrlEn) {
        window.open(res.data.data.messages.whatsappUrlEn, '_blank', 'noopener,noreferrer');
        setMsg('Invite refreshed & ready on WhatsApp.');
        await load();
      }
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Could not resend invite.');
    }
  };

  const handleRemindAll = async () => {
    if (!targetId) return;
    setMsg('');
    try {
      const res = await api.post('/invites/remind-all', { targetType, targetId });
      if (res.data?.success) {
        const count = res.data.data.count || 0;
        setMsg(count > 0 ? `${count} pending invite(s) refreshed.` : 'No pending invites left to remind.');
        await load();
      }
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Could not send reminders.');
    }
  };

  const handleRevoke = async (id: string) => {
    setMsg('');
    try {
      await api.post(`/invites/${id}/revoke`);
      setMsg('Invite cancelled.');
      await load();
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Could not cancel invite.');
    }
  };

  if (!targetId) return null;

  return (
    <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3.5 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-black text-white">Mobile Invites</div>
          <div className="text-emerald-300 font-bold">
            {formatInviteCountSummary(summary.accepted, expectedCount)}
            {summary.pending > 0 ? ` · ${summary.pending} pending` : ''}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {summary.pending > 0 && (
            <button
              type="button"
              onClick={handleRemindAll}
              className="min-h-[36px] px-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold inline-flex items-center gap-1"
            >
              <Bell className="w-3.5 h-3.5" /> Remind all
            </button>
          )}
          <button
            type="button"
            onClick={onOpenInvite}
            className="min-h-[36px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black inline-flex items-center gap-1"
          >
            <UserPlus className="w-3.5 h-3.5" /> Invite
          </button>
        </div>
      </div>

      {msg && <div className="text-[11px] font-bold text-cyan-300">{msg}</div>}
      {loadErr && <div className="text-[11px] font-bold text-amber-300">{loadErr}</div>}

      {loading ? (
        <div className="h-10 rounded-xl bg-slate-900 animate-pulse" />
      ) : invites.length === 0 ? (
        <p className="text-slate-400">No players invited yet — tap Invite to send a WhatsApp, SMS or QR link.</p>
      ) : (
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
          {invites.map((inv) => {
            const chipCls =
              inv.state === 'ACCEPTED'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : inv.state === 'DECLINED' || inv.state === 'REVOKED'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  : inv.state === 'EXPIRED'
                    ? 'bg-slate-800 text-slate-300 border-slate-700'
                    : 'bg-amber-500/15 text-amber-200 border-amber-500/40';
            return (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    {inv.displayNameHint || inv.maskedMobile}{' '}
                    <span className="text-slate-400 font-normal">· {humanInviteRole(inv.role)}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">{inv.maskedMobile}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${chipCls}`}>
                    {humanInviteStatus(inv.state)}
                  </span>
                  {canResendInvite(inv) && (
                    <button
                      type="button"
                      onClick={() => void handleResend(inv.id)}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
                      aria-label="Resend invite"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {inv.state === 'INVITED' && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(inv.id)}
                      className="p-1.5 rounded-lg bg-slate-800 text-rose-300 hover:text-rose-200"
                      aria-label="Cancel invite"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
