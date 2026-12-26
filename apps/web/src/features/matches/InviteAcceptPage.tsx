import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buildMatchIcsContent, humanInviteRole } from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { AlertTriangle, Calendar, CheckCircle2, Flag, MapPin, ShieldCheck, XCircle } from 'lucide-react';

export const InviteAcceptPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [playingRole, setPlayingRole] = useState('All-Rounder');
  const [battingStyle, setBattingStyle] = useState('Right-hand');
  const [bowlingStyle, setBowlingStyle] = useState('Right-arm medium');
  const [consent, setConsent] = useState(false);
  const [isMinor, setIsMinor] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [acceptedInfo, setAcceptedInfo] = useState<any | null>(null);
  const [reported, setReported] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .get(`/invites/token/${encodeURIComponent(token)}`)
      .then((res) => {
        if (res.data?.success) {
          setData(res.data.data);
          if (res.data.data.displayNameHint) setFullName(res.data.data.displayNameHint);
          if (res.data.data.isMinor) setIsMinor(true);
        }
      })
      .catch(() => setData({ state: 'INVALID' }))
      .finally(() => setLoading(false));
  }, [token]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErr(null);
    setSubmitting(true);
    try {
      const res = await api.post(`/invites/token/${encodeURIComponent(token)}/accept`, {
        fullName: fullName.trim(),
        playingRole,
        battingStyle,
        bowlingStyle,
        consentAccepted: consent,
        isMinor,
        guardianConsent,
      });
      if (res.data?.success) setAcceptedInfo(res.data.data);
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Could not accept invite.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (!token) return;
    setSubmitting(true);
    try {
      await api.post(`/invites/token/${encodeURIComponent(token)}/decline`);
      setData({ ...data, state: 'DECLINED' });
    } catch {
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSpam = async () => {
    if (!token) return;
    try {
      await api.post(`/invites/token/${encodeURIComponent(token)}/report-spam`, { reason: 'Unwanted invite' });
      setReported(true);
    } catch {}
  };

  const downloadCalendar = () => {
    const card = data?.matchCard;
    if (!card) return;
    const ics = buildMatchIcsContent({
      title: card.title,
      venue: card.venue,
      startIso: card.scheduledAt || undefined,
      url: window.location.href,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sports-ghuru-match.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md h-64 rounded-3xl bg-slate-900 border border-slate-800 animate-pulse" />
      </div>
    );
  }

  const card = data?.matchCard;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-3 py-8">
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-5 space-y-4 shadow-2xl">
        <div className="text-center space-y-1">
          <div className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-black uppercase">
            Sports Ghuru Invite
          </div>
          {card && <h1 className="text-lg font-black text-white">{card.title}</h1>}
          {card && (card.team1Name || card.team2Name) && (
            <p className="text-sm font-bold text-slate-200">
              {card.team1Name}
              {card.team2Name ? ` vs ${card.team2Name}` : ''}
            </p>
          )}
          {card && (card.dateDMY || card.venue) && (
            <p className="text-xs text-slate-400 flex items-center justify-center gap-1.5 flex-wrap">
              {card.dateDMY && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {card.dateDMY}
                </span>
              )}
              {card.venue && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {card.venue}
                </span>
              )}
            </p>
          )}
        </div>

        {/* Distinct terminal states */}
        {acceptedInfo ? (
          <div className="text-center space-y-3 py-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h2 className="text-lg font-black text-white">{acceptedInfo.message}</h2>
            <p className="text-xs text-slate-300">
              Your slot is confirmed. Add this match to your calendar or view the match centre.
            </p>
            <div className="grid grid-cols-1 gap-2 pt-2">
              <button
                type="button"
                onClick={downloadCalendar}
                className="min-h-[44px] rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold"
              >
                Add to calendar (.ics)
              </button>
              {acceptedInfo.targetType === 'MATCH' && (
                <Link
                  to={`/matches/${acceptedInfo.targetId}`}
                  className="min-h-[46px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center"
                >
                  Open match centre
                </Link>
              )}
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`🏏 I just joined ${card?.title || 'a match'} on Sports Ghuru! Come join our team:\n${window.location.origin}/matches`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] rounded-xl bg-green-600/20 border border-green-500/40 text-green-300 text-xs font-bold flex items-center justify-center"
              >
                Invite your team on WhatsApp
              </a>
            </div>
          </div>
        ) : data?.state === 'EXPIRED' ? (
          <div className="text-center space-y-3 py-4">
            <AlertTriangle className="w-11 h-11 text-amber-400 mx-auto" />
            <h2 className="text-base font-black text-white">This invite has expired</h2>
            <p className="text-xs text-slate-400">
              Ask your match organiser to resend a fresh link — it takes one tap from their lineup screen.
            </p>
            <Link to="/matches" className="inline-flex min-h-[42px] px-4 rounded-xl bg-slate-800 text-white text-xs font-bold items-center">
              Browse matches
            </Link>
          </div>
        ) : data?.state === 'REVOKED' ? (
          <div className="text-center space-y-3 py-4">
            <XCircle className="w-11 h-11 text-rose-400 mx-auto" />
            <h2 className="text-base font-black text-white">Invite cancelled</h2>
            <p className="text-xs text-slate-400">The organiser cancelled this invite link.</p>
          </div>
        ) : data?.state === 'DECLINED' ? (
          <div className="text-center space-y-3 py-4">
            <XCircle className="w-11 h-11 text-slate-400 mx-auto" />
            <h2 className="text-base font-black text-white">You declined this invite</h2>
            <p className="text-xs text-slate-400">Changed your mind? Ask the organiser to send a new link.</p>
          </div>
        ) : data?.state === 'ACCEPTED' ? (
          <div className="text-center space-y-3 py-4">
            <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
            <h2 className="text-base font-black text-white">Already accepted</h2>
            <p className="text-xs text-slate-400">This invite link has already been claimed.</p>
          </div>
        ) : data?.state !== 'INVITED' ? (
          <div className="text-center space-y-3 py-4">
            <AlertTriangle className="w-11 h-11 text-rose-400 mx-auto" />
            <h2 className="text-base font-black text-white">Invalid invite link</h2>
            <p className="text-xs text-slate-400">Double-check the link from WhatsApp or SMS.</p>
          </div>
        ) : (
          <form onSubmit={handleAccept} className="space-y-3 text-xs">
            <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-center font-bold text-emerald-300">
              Invited role: {humanInviteRole(data.role)}
            </div>

            {err && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold">
                {err}
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-200 mb-1">Your name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your display name"
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-200 mb-1">Playing role</label>
                <select value={playingRole} onChange={(e) => setPlayingRole(e.target.value)} className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
                  {['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-200 mb-1">Batting style</label>
                <select value={battingStyle} onChange={(e) => setBattingStyle(e.target.value)} className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
                  <option value="Right-hand">Right-hand</option>
                  <option value="Left-hand">Left-hand</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-200 mb-1">Bowling style</label>
              <select value={bowlingStyle} onChange={(e) => setBowlingStyle(e.target.value)} className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white">
                {['Right-arm medium', 'Right-arm fast', 'Right-arm spin', 'Left-arm fast', 'Left-arm spin', 'Does not bowl'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 mt-0.5"
              />
              <span className="text-slate-300 leading-snug">
                <ShieldCheck className="w-3.5 h-3.5 inline text-emerald-400 mr-1" />
                I agree my number is used only for private match updates (never public or on posters).
              </span>
            </label>

            <label className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isMinor}
                onChange={(e) => setIsMinor(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 mt-0.5"
              />
              <span className="text-slate-300">Player is under 18 (minor privacy mode — name/handle only)</span>
            </label>

            {isMinor && (
              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guardianConsent}
                  onChange={(e) => setGuardianConsent(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 mt-0.5"
                />
                <span className="text-amber-200 font-semibold">
                  Parent / guardian consent given for this minor to join this match.
                </span>
              </label>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleDecline}
                className="min-h-[46px] rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold"
              >
                Decline
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black disabled:opacity-50"
              >
                {submitting ? 'Joining…' : 'Accept & join'}
              </button>
            </div>

            <div className="text-center pt-1">
              {reported ? (
                <span className="text-[11px] text-amber-300">Thanks — reported for review.</span>
              ) : (
                <button
                  type="button"
                  onClick={handleReportSpam}
                  className="text-[11px] text-slate-400 hover:text-rose-300 inline-flex items-center gap-1"
                >
                  <Flag className="w-3 h-3" /> Report spam invite
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
