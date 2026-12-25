import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { TennisOfficialsPanel } from './TennisOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface TennisScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

const SHOT_TAGS = [
  { id: '', label: 'None' },
  { id: 'SERVICE_WINNER', label: 'Srv Win' },
  { id: 'FOREHAND_WINNER', label: 'FH Win' },
  { id: 'BACKHAND_WINNER', label: 'BH Win' },
  { id: 'VOLLEY_WINNER', label: 'Volley' },
  { id: 'DROP_SHOT', label: 'Drop' },
  { id: 'FORCED_ERROR', label: 'Forced Err' },
  { id: 'UNFORCED_ERROR', label: 'Unforced Err' },
];

export const TennisScorerConsole: React.FC<TennisScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [actor, setActor] = useState('');
  const [reason, setReason] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string>(match.team1Name);
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueBusy, setIssueBusy] = useState(false);
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];

  const handleReportIssue = async () => {
    setIssueBusy(true);
    setIssueMsg('');
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Tennis scorer help requested at Game ${state.pointDisplay1 ?? '0'}-${state.pointDisplay2 ?? '0'}.`,
      });
      setIssueMsg('Support ticket sent with live match snapshot.');
    } catch {
      setIssueMsg('Could not reach support — retry when online.');
    } finally {
      setIssueBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <ServerClockBanner matchId={match.id} sport="Tennis" readOnly={isFinalized} />

      {/* Live Status Banners */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {state.isSuspended && (
          <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-black uppercase">
            Suspended — {state.suspensionReason || 'WEATHER'}
          </span>
        )}
        {state.matchPointTeam && (
          <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-black uppercase animate-pulse">
            Match Point — {state.matchPointTeam}
          </span>
        )}
        {!state.matchPointTeam && state.setPointTeam && (
          <span className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black uppercase">
            Set Point — {state.setPointTeam}
          </span>
        )}
        {!state.matchPointTeam && !state.setPointTeam && state.breakPointTeam && (
          <span className="px-3 py-1 rounded-xl bg-cyan-500 text-slate-950 font-black uppercase">
            Break Point — {state.breakPointTeam}
          </span>
        )}
        {state.changeEndsPrompt && (
          <span className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-black">
            {state.changeEndsPrompt}
          </span>
        )}
        {state.ballChangeDue && (
          <span className="px-3 py-1 rounded-xl bg-lime-500/20 border border-lime-500/40 text-lime-200 font-black">
            New Balls Due!
          </span>
        )}
      </div>

      {/* Live Tennis Game Point & Server Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-lime-500/15 border border-lime-500/35 text-lime-300 font-black text-sm tabular-nums">
              Game: {state.pointDisplay1 ?? '0'} – {state.pointDisplay2 ?? '0'}
            </span>
            {state.isInTiebreak && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-300 font-black">
                Tiebreak (to {state.activeTbTarget || 7}): {state.tbPoints1 ?? 0}–{state.tbPoints2 ?? 0}
              </span>
            )}
            <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 font-bold">
              {state.courtSide || 'DEUCE'} Court
            </span>
            {state.currentServer && (
              <span className="text-cyan-300 font-bold">
                ● Serve: {state.currentServer} {state.serveFaultsInPoint === 1 ? '(2nd Srv)' : '(1st Srv)'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Tennis rules help"
              onClick={() => setShowHelp((s) => !s)}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={issueBusy}
              onClick={() => void handleReportIssue()}
              className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <LifeBuoy className="w-3.5 h-3.5" /> Help
            </button>
          </div>
        </div>

        {issueMsg && <div className="text-[11px] font-bold text-amber-300">{issueMsg}</div>}

        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">ITF Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300 leading-relaxed">
                <strong>Scoring:</strong> 0/15/30/40/Deuce/AD (or No-Ad deciding point). Tiebreak at 6-6 (7-pt or 10-pt final set): serve 1 then 2-2, change ends every 6 pts. First TB server receives Game 1 next set.{' '}
                <strong>Code ladder:</strong> Warning → Point → Game → Default. 25s serve clock, 90s changeovers, 120s set breaks.
              </p>
            ) : (
              <p className="text-slate-300 leading-relaxed">
                <strong>புள்ளிகள்:</strong> 0/15/30/40/டியூஸ்/அட்வான்டேஜ் (அல்லது No-Ad முடிவுப் புள்ளி). 6-6ல் டைபிரேக் (1, 2-2 சர்வீஸ் முறை, 6 புள்ளிகளுக்கு பக்கம் மாற்றம்).{' '}
                <strong>விதிமீறல் வரிசை:</strong> எச்சரிக்கை → புள்ளி அபராதம் → கேம் அபராதம் → தகுதிநீக்கம். 25 விநாடி சர்வீஸ் கடிகாரம்.
              </p>
            )}
          </div>
        )}

        {/* Optional Shot Reason Tag */}
        <div className="space-y-1">
          <div className="text-[10px] font-black uppercase text-slate-400">Optional Shot Reason Tag</div>
          <div className="flex flex-wrap gap-1.5">
            {SHOT_TAGS.map((t) => (
              <button
                key={t.id || 'none'}
                type="button"
                onClick={() => setReason(t.id)}
                className={`min-h-[32px] px-2.5 rounded-lg border font-bold text-[11px] ${
                  reason === t.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black'
                    : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {players.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {players.map((p, idx) => (
              <button
                key={`${p.playerName}-${idx}`}
                type="button"
                onClick={() => setActor(actor === p.playerName ? '' : p.playerName)}
                className={`min-h-[36px] px-3 py-1 rounded-xl font-bold border ${
                  actor === p.playerName
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                    : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {p.playerName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Per-Player Touch Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { side: match.team1Name, pt: state.pointDisplay1 ?? '0' },
          { side: match.team2Name, pt: state.pointDisplay2 ?? '0' },
        ].map(({ side, pt }) => (
          <div
            key={side}
            onClick={() => setSelectedTeam(side)}
            className={`bg-brand-card border rounded-2xl p-4 space-y-2.5 cursor-pointer ${
              selectedTeam === side ? 'border-emerald-500/60' : 'border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-white truncate">{side}</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 font-black tabular-nums">
                {pt}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'POINT',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    payload: reason ? { reason } : {},
                    commentary: `Point won by ${side}${actor ? ` (${actor})` : ''}${reason ? ` — ${reason.replace(/_/g, ' ')}` : ''}`,
                  })
                }
                className="touch-target py-3.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 POINT
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'ACE',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    payload: { reason: 'ACE' },
                    commentary: `ACE by ${actor || side}!`,
                  })
                }
                className="touch-target py-3.5 bg-blue-600 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ ACE
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'WINNER',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    payload: { reason: reason || 'FOREHAND_WINNER' },
                    commentary: `Clean Winner by ${actor || side}!`,
                  })
                }
                className="touch-target py-2.5 bg-slate-800 text-cyan-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Winner
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'UNFORCED_ERROR',
                    teamName: side,
                    actorName: actor || side,
                    value: 0,
                    payload: { reason: 'UNFORCED_ERROR' },
                    commentary: `Unforced Error against ${actor || side}`,
                  })
                }
                className="touch-target py-2.5 bg-slate-800 text-slate-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Unforced Err
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'FIRST_SERVE_FAULT',
                    teamName: side,
                    actorName: actor || side,
                    value: 0,
                    commentary: `1st Serve Fault (${actor || side})`,
                  })
                }
                className="touch-target py-2.5 bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                1st Fault
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'DOUBLE_FAULT',
                    teamName: side,
                    actorName: actor || side,
                    value: 1,
                    commentary: `Double Fault against ${actor || side}`,
                  })
                }
                className="touch-target py-2.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Double Fault
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Chair Umpire Officials Panel */}
      <TennisOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        selectedTeamName={selectedTeam}
        actor={actor}
        onSendEvent={onSendEvent}
      />
    </div>
  );
};
