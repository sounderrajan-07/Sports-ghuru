import React, { useState } from 'react';
import { HelpCircle, LifeBuoy } from 'lucide-react';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { BadmintonOfficialsPanel } from './BadmintonOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface BadmintonScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

const REASON_TAGS = [
  { id: '', label: 'None' },
  { id: 'SMASH_WINNER', label: 'Smash' },
  { id: 'NET_KILL', label: 'Net Kill' },
  { id: 'DROP_SHOT', label: 'Drop' },
  { id: 'CLEAR', label: 'Clear' },
  { id: 'DRIVE', label: 'Drive' },
  { id: 'UNFORCED_ERROR_OUT', label: 'Opp Out' },
  { id: 'UNFORCED_ERROR_NET', label: 'Opp Net' },
  { id: 'SERVICE_ERROR', label: 'Srv Err' },
];

export const BadmintonScorerConsole: React.FC<BadmintonScorerConsoleProps> = ({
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
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const activeSet = sets[sets.length - 1] || { setNumber: 1, team1Points: 0, team2Points: 0 };
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];
  const courts = state.courts || { team1: [match.team1Name, match.team1Name], team2: [match.team2Name, match.team2Name] };

  const handleReportIssue = async () => {
    setIssueBusy(true);
    setIssueMsg('');
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Badminton scorer help requested at Game ${activeSet.setNumber} (${activeSet.team1Points}-${activeSet.team2Points}).`,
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
      <ServerClockBanner matchId={match.id} sport="Badminton" readOnly={isFinalized} />

      {/* Live Status Banners */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {state.matchPointTeam && (
          <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-black uppercase animate-pulse">
            Match Point — {state.matchPointTeam}
          </span>
        )}
        {!state.matchPointTeam && state.gamePointTeam && (
          <span className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black uppercase">
            Game Point — {state.gamePointTeam}
          </span>
        )}
        {state.intervalActive && (
          <span className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-black">
            Interval Active (60s mid-game / 120s between games)
          </span>
        )}
        {state.changeEndsPrompt && (
          <span className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-black">
            {state.changeEndsPrompt}
          </span>
        )}
      </div>

      {/* Live BWF Service Court Visual */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-300 font-black">
              Game {activeSet.setNumber} • {activeSet.team1Points}-{activeSet.team2Points}
            </span>
            {state.serviceCourt && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 font-bold">
                Court: {state.serviceCourt === 'EVEN_RIGHT' ? 'RIGHT (Even)' : 'LEFT (Odd)'}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 font-bold">
              {state.category || (state.isDoubles ? 'MD' : 'MS')} • {state.presetKey || 'BWF_3X21'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Badminton rules help"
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
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: 'NEXT_SET', commentary: 'Started next Badminton game.' })}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
            >
              Start Next Game
            </button>
          </div>
        </div>

        {issueMsg && <div className="text-[11px] font-bold text-amber-300">{issueMsg}</div>}

        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">BWF Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300 leading-relaxed">
                <strong>3×21:</strong> Win by 2 from 20-all (cap 30), interval &amp; G3 switch at 11.{' '}
                <strong>3×15 (from 4 Jan 2027):</strong> Win by 2 from 14-all (cap 21), interval &amp; G3 switch at 8.{' '}
                Even score serves from Right, odd from Left. Serving side swaps only when winning a rally on serve. 2 unsuccessful IRS challenges per match.
              </p>
            ) : (
              <p className="text-slate-300 leading-relaxed">
                <strong>3×21:</strong> 20-20க்குப் பின் 2 புள்ளி வித்தியாசம் (அதிகபட்சம் 30), 11ல் இடைவேளை/பக்கம் மாற்றம்.{' '}
                <strong>3×15 (ஜன 4, 2027 முதல்):</strong> 14-14க்குப் பின் 2 புள்ளி வித்தியாசம் (அதிகபட்சம் 21), 8ல் இடைவேளை/பக்கம் மாற்றம்.{' '}
                இரட்டை எண் வலது புறம், ஒற்றை எண் இடது புறம் சர்வீஸ். ஒரு போட்டிக்கு 2 தவறான சேலஞ்ச்கள் மட்டுமே.
              </p>
            )}
          </div>
        )}

        {/* Server / Receiver + Doubles Positions */}
        {(state.currentServer || state.currentReceiver) && (
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
            <div>
              <div className="text-[11px] font-bold uppercase text-amber-300">● Server</div>
              <div className="font-black text-white text-sm truncate">{state.currentServer}</div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-cyan-300">Receiver</div>
              <div className="font-black text-white text-sm truncate">{state.currentReceiver}</div>
            </div>
          </div>
        )}

        {state.isDoubles && (
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-1">
              <div className="font-black text-emerald-300 truncate">{match.team1Name}</div>
              <div>R (Even): <strong className="text-white">{courts.team1?.[0]}</strong></div>
              <div>L (Odd): <strong className="text-white">{courts.team1?.[1]}</strong></div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/30 space-y-1">
              <div className="font-black text-amber-300 truncate">{match.team2Name}</div>
              <div>R (Even): <strong className="text-white">{courts.team2?.[0]}</strong></div>
              <div>L (Odd): <strong className="text-white">{courts.team2?.[1]}</strong></div>
            </div>
          </div>
        )}

        {/* Optional Rally Reason Tag */}
        <div className="space-y-1">
          <div className="text-[10px] font-black uppercase text-slate-400">Optional Rally Reason Tag</div>
          <div className="flex flex-wrap gap-1.5">
            {REASON_TAGS.map((t) => (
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

        {/* Player Actor Selector */}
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

      {/* One-Thumb Rally & Fault Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[match.team1Name, match.team2Name].map((side) => (
          <div
            key={side}
            onClick={() => setSelectedTeam(side)}
            className={`bg-brand-card border rounded-2xl p-4 space-y-2.5 cursor-pointer ${
              selectedTeam === side ? 'border-emerald-500/60' : 'border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-black text-sm text-white truncate">{side}</div>
              {selectedTeam === side && (
                <span className="text-[10px] font-black text-emerald-400 uppercase">Selected</span>
              )}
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
                    commentary: `Point for ${side}${actor ? ` (${actor})` : ''}${reason ? ` — ${reason.replace(/_/g, ' ')}` : ''}`,
                  })
                }
                className="touch-target py-3.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 RALLY POINT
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
                    payload: { reason: reason || 'SMASH_WINNER' },
                    commentary: `ACE / SMASH WINNER by ${actor || side}!`,
                  })
                }
                className="touch-target py-3.5 bg-blue-600 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ Ace / Smash
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: 'FAULT',
                    teamName: side,
                    actorName: actor || side,
                    value: 0,
                    payload: reason ? { reason } : {},
                    commentary: `Service/Court Fault against ${actor || side}`,
                  })
                }
                className="col-span-2 touch-target py-2.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Fault (Awards point to opponent)
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Officials Panel */}
      <BadmintonOfficialsPanel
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
