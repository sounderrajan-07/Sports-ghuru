import React, { useState } from 'react';
import { ArrowLeftRight, Clock, HelpCircle, LifeBuoy, Target } from 'lucide-react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { PlayerSelectionCard } from '../../ui/PlayerSelectionCard.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { BasketballOfficialsPanel } from './BasketballOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface BasketballScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const BasketballScorerConsole: React.FC<BasketballScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [selectedSide, setSelectedSide] = useState<'team1' | 'team2'>('team1');
  const [selectedPlayer, setSelectedPlayer] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');
  const [shotCoords, setShotCoords] = useState<{ x: number; y: number } | null>(null);
  const [showCourt, setShowCourt] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [issueStatus, setIssueStatus] = useState('');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const is3x3 = Boolean(state.is3x3 || rules.is3x3);
  const dqPlayers: string[] = state.disqualifiedPlayers || [];
  const foulCounts: Record<string, number> = state.playerFouls || {};
  const foulLimit = Number(rules.personalFoulLimit ?? 5);

  const selectedTeamName = selectedSide === 'team1' ? match.team1Name : match.team2Name;
  const sideEntries = selectedSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const sideState = selectedSide === 'team1' ? state.team1 || {} : state.team2 || {};
  const onCourt: string[] = sideState.onCourt || sideEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const bench = sideEntries.filter((p) => !onCourt.includes(p.playerName) && !dqPlayers.includes(p.playerName));
  const actor = selectedPlayer || selectedTeamName;

  const fireShot = (eventType: string, label: string, pts: number) => {
    onSendEvent({
      eventType,
      teamName: selectedTeamName,
      actorName: actor,
      value: pts,
      payload: {
        ...(shotCoords ? { x: shotCoords.x, y: shotCoords.y } : {}),
        ...(eventType === 'AND_ONE' ? { points: is3x3 ? 1 : 2 } : {}),
      },
      commentary: `${label} by ${actor} (${selectedTeamName}).`,
    });
    setShotCoords(null);
  };

  return (
    <div className="space-y-4">
      {match?.id && <ServerClockBanner matchId={match.id} sport="Basketball" />}

      {/* Period & Shot Clock Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 font-black text-white">
          <Clock className="w-4 h-4 text-amber-400" />
          <span>Period: {state.currentQuarter || (is3x3 ? 'REG' : 'Q1')}</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
            Shot Clock: {rules.shotClockSeconds ?? (is3x3 ? 12 : 24)}s
          </span>
          {is3x3 && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-black">
              FIBA 3x3 (First to 21)
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {!is3x3 && (
            <>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'HALF_TIME', commentary: 'Half-time called.' })} className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold disabled:opacity-40">
                Half Time
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'NEXT_QUARTER', commentary: 'Advanced to next quarter.' })} className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold disabled:opacity-40">
                Next Quarter
              </button>
            </>
          )}
          <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'OVERTIME', commentary: 'Overtime period started.' })} className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold disabled:opacity-40">
            Overtime (OT)
          </button>
        </div>
      </div>

      {/* Team Switcher (FIXED: reads real state.team1.teamFouls / inBonus) & On-Court Roster */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              const ts = side === 'team1' ? state.team1 || {} : state.team2 || {};
              const tf = ts.teamFouls ?? ts.qFouls ?? 0;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSelectedSide(side);
                    setSelectedPlayer('');
                  }}
                  className={`touch-target px-4 py-2 rounded-xl font-black border inline-flex items-center gap-1.5 ${
                    selectedSide === side
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  <span>{nm} (TF: {tf})</span>
                  {ts.inBonus && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">
                      BONUS
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => setSubSheetOpen(true)}
            className="touch-target px-3.5 py-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeftRight className="w-4 h-4" /> Sub Player
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {sideEntries.map((p, idx) => {
            const fouls = foulCounts[p.playerName] || 0;
            const isDq = !is3x3 && (dqPlayers.includes(p.playerName) || fouls >= foulLimit);
            return (
              <PlayerSelectionCard
                key={`${p.playerName}-${idx}`}
                name={p.playerName}
                role={`${p.role}${is3x3 ? ` • PF: ${fouls}` : ` • PF: ${fouls}/${foulLimit}`}`}
                photoUrl={p.photoUrl}
                jerseyNumber={p.jerseyNumber}
                isVerified={p.isVerified}
                isCaptain={p.isCaptain}
                selected={selectedPlayer === p.playerName}
                disabled={isDq}
                disabledReason={isDq ? `Fouled Out (${fouls}/${foulLimit})` : undefined}
                onSelect={() => setSelectedPlayer(selectedPlayer === p.playerName ? '' : p.playerName)}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setShowCourt((v) => !v)}
            className={`min-h-[34px] px-2.5 rounded-lg border font-bold inline-flex items-center gap-1 ${
              showCourt ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 border-slate-700 text-amber-300'
            }`}
          >
            <Target className="w-3.5 h-3.5" /> Shot Chart {shotCoords ? `(${shotCoords.x}, ${shotCoords.y})` : ''}
          </button>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setHelpOpen((v) => !v)} className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold inline-flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" /> FIBA Rules ?
            </button>
            <button type="button" onClick={() => setIssueOpen((v) => !v)} className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-rose-300 font-bold inline-flex items-center gap-1">
              <LifeBuoy className="w-3.5 h-3.5" /> Report Issue
            </button>
          </div>
        </div>

        {showCourt && (
          <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold">Tap court to tag shot location before pressing Made / Missed:</div>
            <svg
              viewBox="0 0 100 60"
              className="w-full max-w-sm h-40 rounded-lg bg-amber-950/30 border border-amber-500/40 cursor-crosshair mx-auto"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                const y = Math.round(((e.clientY - rect.top) / rect.height) * 60);
                setShotCoords({ x, y });
              }}
            >
              <rect x="2" y="2" width="96" height="56" fill="none" stroke="#f59e0b" strokeOpacity="0.4" strokeWidth="0.8" />
              <rect x="34" y="2" width="32" height="26" fill="none" stroke="#f59e0b" strokeOpacity="0.4" strokeWidth="0.8" />
              <path d="M 10 2 Q 50 58 90 2" fill="none" stroke="#10b981" strokeOpacity="0.6" strokeWidth="1" />
              <circle cx="50" cy="8" r="2.2" fill="none" stroke="#f97316" strokeWidth="1" />
              {shotCoords && <circle cx={shotCoords.x} cy={shotCoords.y} r="2.5" fill="#22d3ee" />}
            </svg>
          </div>
        )}

        {helpOpen && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1.5 text-[11px]">
            <div className="flex justify-between items-center">
              <span className="font-black text-cyan-300">FIBA Quick Rules</span>
              <div className="flex gap-1">
                {(['en', 'ta'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setHelpLang(l)} className={`px-2 py-0.5 rounded font-bold ${helpLang === l ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                    {l === 'ta' ? 'தமிழ்' : 'EN'}
                  </button>
                ))}
              </div>
            </div>
            {helpLang === 'en' ? (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                <li><strong>Shot Clock:</strong> 24s on new possession, 14s on offensive rebound; 12s full reset in 3x3.</li>
                <li><strong>Fouls &amp; Bonus:</strong> 5 personal fouls = fouled out. 5th team foul in quarter = 2 FTs (carries Q4 → OT).</li>
                <li><strong>3x3 Mode:</strong> 1/2-pt scoring, first to 21, fouls 7–9 = 2 FT, 10+ = 2 FT + possession, OT first to 2.</li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                <li><strong>ஷாட் கிளாக்:</strong> புதிய பொஸஷன் 24 விநாடி, Offensive Rebound 14 விநாடி; 3x3-ல் 12 விநாடி.</li>
                <li><strong>பவுல்கள்:</strong> 5 பர்சனல் பவுல் = வெளியேற்றம். அணியின் 5-வது பவுல் முதல் 2 ஃப்ரீ த்ரோ.</li>
                <li><strong>3x3 விதி:</strong> 1/2 புள்ளி ஆட்டம், 21 புள்ளி முதலில் எடுத்தவர் வெற்றி, OT-ல் முதலில் 2 புள்ளி.</li>
              </ul>
            )}
          </div>
        )}

        {issueOpen && (
          <div className="p-3 rounded-xl bg-slate-950 border border-rose-500/30 space-y-2">
            <textarea
              rows={2}
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
              placeholder="Describe scoring/clock issue (live state auto-attaches)..."
              className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.post(`/matches/${match.id}/support-issue`, { summary: issueText || 'Basketball console issue', category: 'BASKETBALL_CONSOLE' });
                  setIssueStatus('Issue reported with live match state attached.');
                  setIssueText('');
                } catch {
                  setIssueStatus('Could not submit issue while offline.');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-black text-[11px]"
            >
              Send to Support Queue
            </button>
            {issueStatus && <p className="text-[11px] text-emerald-300 font-bold">{issueStatus}</p>}
          </div>
        )}
      </div>

      {/* Large Touch Scoring Keypad (5v5 or 3x3 aware!) */}
      <div className="grid grid-cols-3 gap-2.5">
        {is3x3 ? (
          <>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('ARC_1PT', '1PT Basket', 1)} className="touch-target py-4 rounded-2xl bg-emerald-500 text-slate-950 font-black text-base disabled:opacity-40">
              +1 Arc
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('ARC_2PT', '2PT Arc', 2)} className="touch-target py-4 rounded-2xl bg-blue-600 text-white font-black text-base disabled:opacity-40">
              +2 Arc
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('FREE_THROW', 'Free Throw (+1)', 1)} className="touch-target py-4 rounded-2xl bg-slate-800 text-white font-black text-base disabled:opacity-40">
              +1 FT
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('TWO_POINTER', '2-Pointer', 2)} className="touch-target py-4 rounded-2xl bg-emerald-500 text-slate-950 font-black text-base disabled:opacity-40">
              +2 PT
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('THREE_POINTER', '3-Pointer', 3)} className="touch-target py-4 rounded-2xl bg-blue-600 text-white font-black text-base disabled:opacity-40">
              +3 PT
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => fireShot('FREE_THROW', 'Free Throw (+1)', 1)} className="touch-target py-4 rounded-2xl bg-slate-800 text-white font-black text-base disabled:opacity-40">
              +1 FT
            </button>
          </>
        )}
      </div>

      {/* Misses & Stat Actions */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {[
          { type: 'TWO_MISS', label: '2PT Miss', cls: 'bg-slate-900 border border-slate-700 text-slate-400' },
          { type: 'THREE_MISS', label: '3PT Miss', cls: 'bg-slate-900 border border-slate-700 text-slate-400' },
          { type: 'FT_MISS', label: 'FT Miss', cls: 'bg-slate-900 border border-slate-700 text-slate-400' },
          { type: 'AND_ONE', label: 'And-One!', cls: 'bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black' },
          { type: 'REBOUND', label: 'Rebound', cls: 'bg-slate-800 text-slate-200' },
          { type: 'ASSIST', label: 'Assist', cls: 'bg-slate-800 text-cyan-300' },
          { type: 'STEAL', label: 'Steal', cls: 'bg-slate-800 text-emerald-300' },
          { type: 'BLOCK', label: 'Block', cls: 'bg-slate-800 text-blue-300' },
          { type: 'TURNOVER', label: 'Turnover', cls: 'bg-slate-800 text-rose-300' },
        ].map((btn) => (
          <button
            key={btn.type}
            type="button"
            disabled={busy || isFinalized}
            onClick={() => fireShot(btn.type, btn.label, btn.type === 'AND_ONE' ? (is3x3 ? 1 : 2) : 0)}
            className={`touch-target py-2.5 rounded-xl font-bold text-xs disabled:opacity-40 ${btn.cls}`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Phase 4: Table Officials Panel (Timeouts, Fouls, Arrow/Shot Clock, IRS) */}
      <BasketballOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        selectedTeamName={selectedTeamName}
        selectedPlayer={selectedPlayer}
        onSendEvent={onSendEvent}
      />

      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Basketball Substitution (${selectedTeamName})`}
        subtitle="Dead ball only. Disqualified players are blocked automatically."
        footer={
          <button
            type="button"
            disabled={!subOff || !subOn || busy}
            onClick={() => {
              onSendEvent({
                eventType: 'SUBSTITUTION',
                teamName: selectedTeamName,
                actorName: subOff,
                secondaryActorName: subOn,
                payload: { playerOff: subOff, playerOn: subOn, deadBall: true },
                commentary: `${selectedTeamName} substitution: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-blue-600 text-white font-black text-xs disabled:opacity-40"
          >
            Confirm Court Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Outgoing Player (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select on-court player --</option>
              {onCourt.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Bench Player (ON)</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select eligible bench player --</option>
              {bench.map((p) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
