import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Receipt,
  MessageSquare,
  CheckCircle2,
  ExternalLink,
  Award,
  Gavel,
  Sparkles,
  Printer,
  Send,
} from 'lucide-react';
import { api } from '../../lib/api.js';

interface Props {
  tournament: any;
  venues: any[];
  onRefresh?: () => void;
}

export const OrganiserPowerPackPanel: React.FC<Props> = ({ tournament, venues, onRefresh }) => {
  const [subTab, setSubTab] = useState<'schedule' | 'fees' | 'broadcast'>('broadcast');
  const [statusMsg, setStatusMsg] = useState('');

  // Schedule Optimiser state
  const [venueName, setVenueName] = useState(venues?.[0]?.name || tournament?.venue || 'Main Ground');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('07:30');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [restGapMinutes, setRestGapMinutes] = useState(30);
  const [scheduleResult, setScheduleResult] = useState<any>(null);
  const [scheduling, setScheduling] = useState(false);

  // Receipts state
  const [activeReceipt, setActiveReceipt] = useState<any>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  // Broadcast state
  const [broadcastData, setBroadcastData] = useState<{
    templates: any[];
    captains: any[];
    sendLog: any[];
  }>({ templates: [], captains: [], sendLog: [] });
  const [selectedTemplateId, setSelectedTemplateId] = useState('SCHEDULE_UPDATE');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [lastRecipients, setLastRecipients] = useState<any[]>([]);

  const loadBroadcasts = async () => {
    if (!tournament?.id) return;
    try {
      const res: any = await api.get(`/tournament-os/${tournament.id}/broadcasts`);
      if (res?.data) {
        setBroadcastData({
          templates: res.data.templates || [],
          captains: res.data.captains || [],
          sendLog: res.data.sendLog || [],
        });
        if (!broadcastMsg && res.data.templates?.[0]?.body) {
          setBroadcastMsg(res.data.templates[0].body);
        }
      }
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadBroadcasts();
  }, [tournament?.id]);

  const handleOptimiseSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduling(true);
    setStatusMsg('');
    try {
      const res: any = await api.post(`/tournament-os/${tournament.id}/fixtures/schedule`, {
        venueName,
        startDate,
        startTime,
        durationMinutes: Number(durationMinutes) || 90,
        restGapMinutes: Number(restGapMinutes) || 30,
      });
      setScheduleResult(res?.data || null);
      setStatusMsg('Schedule optimised with rest-gap conflict check.');
      onRefresh?.();
    } catch (err: any) {
      setStatusMsg(err?.message || 'Could not optimise schedule.');
    } finally {
      setScheduling(false);
    }
  };

  const handleViewReceipt = async (regId: string) => {
    setLoadingReceipt(true);
    try {
      const res: any = await api.get(`/tournaments/registrations/${regId}/entry-fee/receipt`);
      setActiveReceipt(res?.data || null);
    } catch (err: any) {
      setStatusMsg(err?.message || 'Could not load receipt');
    } finally {
      setLoadingReceipt(false);
    }
  };

  const handleToggleOptIn = async (targetKey: string, current: boolean) => {
    try {
      await api.patch(`/tournament-os/${tournament.id}/broadcasts/opt-in`, { targetKey, optedIn: !current });
      await loadBroadcasts();
    } catch (err: any) {
      setStatusMsg(err?.message || 'Failed to update opt-in');
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastMsg.trim()) return;
    setSendingBroadcast(true);
    setStatusMsg('');
    try {
      const res: any = await api.post(`/tournament-os/${tournament.id}/broadcasts`, { templateId: selectedTemplateId, message: broadcastMsg });
      setLastRecipients(res?.data?.recipients || []);
      setStatusMsg(`Broadcast logged for ${res?.data?.recipientCount || 0} opted-in captain(s).`);
      await loadBroadcasts();
    } catch (err: any) {
      setStatusMsg(err?.message || 'Failed to send broadcast');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const registrations: any[] = Array.isArray(tournament?.registrations) ? tournament.registrations : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Organiser Power Pack
          </p>
          <h3 className="text-base font-black text-white mt-0.5">{tournament?.title}</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {tournament?.slug && (
            <Link
              to={`/tournaments/${tournament.slug}/auction`}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 flex items-center gap-1.5"
            >
              <Gavel className="w-3.5 h-3.5" /> Auction Board
            </Link>
          )}
          <Link
            to="/certificates"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-emerald-300 flex items-center gap-1.5"
          >
            <Award className="w-3.5 h-3.5" /> Certificates
          </Link>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'broadcast', label: 'WhatsApp Broadcasts', icon: MessageSquare },
          { id: 'fees', label: `UPI Fees & Receipts (${registrations.length})`, icon: Receipt },
          { id: 'schedule', label: 'AI Schedule Optimiser', icon: CalendarClock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition ${
                subTab === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WHATSAPP BROADCAST */}
      {subTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h4 className="text-sm font-black text-white">Compose Captain Broadcast</h4>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Template</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTemplateId(id);
                  const tpl = broadcastData.templates.find((x) => x.id === id);
                  if (tpl) setBroadcastMsg(tpl.body);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-bold"
              >
                {broadcastData.templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>{tpl.label}</option>
                ))}
                <option value="CUSTOM">Custom Message</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Message</label>
              <textarea
                rows={4}
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Write announcement for opted-in captains..."
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <button
              type="button"
              disabled={sendingBroadcast || !broadcastMsg.trim()}
              onClick={handleSendBroadcast}
              className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" /> {sendingBroadcast ? 'Logging Broadcast...' : 'Broadcast & Generate WhatsApp Links'}
            </button>

            {lastRecipients.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-black text-emerald-400 uppercase">Ready to Send via WhatsApp</p>
                {lastRecipients.map((r) => (
                  <a
                    key={r.key}
                    href={r.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white hover:border-emerald-500/40"
                  >
                    <span>{r.teamName} ({r.captainName})</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      Open WA <ExternalLink className="w-3.5 h-3.5" />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
              <h4 className="text-sm font-black text-white">Captain Opt-In List ({broadcastData.captains.length})</h4>
              {broadcastData.captains.length === 0 ? (
                <p className="text-xs text-slate-400">No teams or registrations yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {broadcastData.captains.map((c) => (
                    <div key={c.key} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      <div>
                        <p className="font-bold text-white">{c.teamName}</p>
                        <p className="text-[11px] text-slate-400">{c.captainName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleOptIn(c.key, c.optedIn)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                          c.optedIn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {c.optedIn ? 'Opted In' : 'Opted Out'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
              <h4 className="text-sm font-black text-white">Broadcast Send Log ({broadcastData.sendLog.length})</h4>
              {broadcastData.sendLog.length === 0 ? (
                <p className="text-xs text-slate-400">No broadcasts sent yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {broadcastData.sendLog.map((log) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-black text-amber-300">{log.templateId}</span>
                        <span className="text-slate-400">{new Date(log.sentAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-300 line-clamp-2">{log.message}</p>
                      <p className="text-[11px] text-emerald-400 font-bold">{log.recipientCount} recipient(s) logged</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPI ENTRY FEES & RECEIPTS */}
      {subTab === 'fees' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-white">Entry-Fee Status & Receipts</h4>
            <span className="text-xs font-bold text-amber-300">
              Entry Fee: ₹{Number(tournament?.entryFeeInr || 0)}
            </span>
          </div>
          {registrations.length === 0 ? (
            <p className="text-xs text-slate-400">No team/athlete registrations yet.</p>
          ) : (
            <div className="space-y-2">
              {registrations.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                  <div>
                    <p className="font-black text-white">{r.teamOrParticipantName}</p>
                    <p className="text-[11px] text-slate-400">Status: {r.status} · Payment: {r.paymentStatus}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      r.paymentStatus === 'PAID' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {r.paymentStatus}
                    </span>
                    <button
                      type="button"
                      disabled={loadingReceipt}
                      onClick={() => handleViewReceipt(r.id)}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center gap-1"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Receipt
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeReceipt && (
            <div className="mt-3 p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-black text-emerald-400">UPI FEE RECEIPT · {activeReceipt.receiptNo}</p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-300">
                <p><span className="text-slate-500">Tournament:</span> {activeReceipt.tournamentTitle}</p>
                <p><span className="text-slate-500">Participant:</span> {activeReceipt.participantName}</p>
                <p><span className="text-slate-500">Amount:</span> ₹{activeReceipt.amountInr}</p>
                <p><span className="text-slate-500">Status:</span> {activeReceipt.paymentStatus}</p>
                {activeReceipt.paymentId && <p className="col-span-2"><span className="text-slate-500">Payment Ref:</span> {activeReceipt.paymentId}</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AI SCHEDULE OPTIMISER */}
      {subTab === 'schedule' && (
        <form onSubmit={handleOptimiseSchedule} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h4 className="text-sm font-black text-white">Auto-Schedule Fixtures (Grounds, Timings & Rest Gaps)</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Ground / Venue</label>
              <input
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Match / Rest Gap (mins)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-1/2 min-h-[40px] px-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  type="number"
                  value={restGapMinutes}
                  onChange={(e) => setRestGapMinutes(Number(e.target.value))}
                  className="w-1/2 min-h-[40px] px-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={scheduling}
            className="min-h-[42px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
          >
            {scheduling ? 'Optimising Schedule...' : 'Run Schedule Optimiser'}
          </button>
          {scheduleResult && (
            <p className="text-xs text-emerald-300 font-bold">
              Updated {Array.isArray(scheduleResult.scheduled) ? scheduleResult.scheduled.length : 0} fixture(s).
            </p>
          )}
        </form>
      )}
    </div>
  );
};
