import React, { useState } from 'react';
import { ArrowLeftRight, HelpCircle, LifeBuoy, Shield } from 'lucide-react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { VolleyballOfficialsPanel } from './VolleyballOfficialsPanel.js';
import { api } from '../../../lib/api.js';

interface VolleyballScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const VolleyballScorerConsole: React.FC<VolleyballScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [selectedSide, setSelectedSide] = useState<'team1' | 'team2'>('team1');
  const [actor, setActor] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [isLibero, setIsLibero] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [issueStatus, setIssueStatus] = useState('');

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const isBeach = Boolean(state.isBeach || rules.isBeach);
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const activeSet = sets[sets.length - 1] || { setNumber: 1, team1Points: 0, team2Points: 0 };

  const selectedTeamName = selectedSide === 'team1' ? match.team1Name : match.team2Name;
  const sideState = selectedSide === 'team1' ? state.team1 || {} : state.team2 || {};
  const sideEntries = selectedSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const rotation: string[] =
    sideState.rotation || sideEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').slice(0, isBeach ? 2 : 6).map((p) => p.playerName);
  const currentServer = sideState.currentServer || rotation[0];
  const bench = sideEntries.filter((p) => (isLibero ? p.isLibero : !rotation.includes(p.playerName) && !p.isLibero));
  const maxSubs = Number(rules.maxSubsPerSet ?? 6);
  const subsUsed = Number(sideState.subsUsedInSet ?? 0);

  return (
    <div className="space-y-4">
      {match?.id && <ServerClockBanner matchId={match.id} sport="Volleyball" />}

      {/* Set & Serving / Live Indicators Header */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-black tabular-nums">
            Set {activeSet.setNumber} • {activeSet.team1Points} - {activeSet.team2Points}
          </span>
          {state.servingTeam && <span className="text-emerald-400 font-bold">● Serving: {state.servingTeam}</span>}
          {state.matchPointTeam && <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px]">MATCH PT: {state.matchPointTeam}</span>}
          {!state.matchPointTeam && state.setPointTeam && <span className="px-2 py-0.5 rounded bg-blue-500 text-white font-black text-[10px]">SET PT: {state.setPointTeam}</span>}
          {activeSet.switchEndsDue && <span className="px-2 py-0.5 rounded bg-rose-500 text-white font-black text-[10px]">SWITCH ENDS</span>}
          {activeSet.technicalTimeoutTriggered && <span className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-black text-[10px]">TECH TO (21)</span>}
        </div>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => onSendEvent({ eventType: 'NEXT_SET', commentary: 'Started next Volleyball set.' })}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
        >
          Start Next Set
        </button>
      </div>

      {/* Rotation Visualizer + Help / Support */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSelectedSide(side);
                    setActor('');
                  }}
                  className={`touch-target px-4 py-2 rounded-xl font-black border ${
                    selectedSide === side
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {nm}
                </button>
              );
            })}
          </div>
          {!isBeach && (
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => setSubSheetOpen(true)}
              className="touch-target px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <ArrowLeftRight className="w-4 h-4" /> Sub ({subsUsed}/{maxSubs}) / Libero
            </button>
          )}
        </div>

        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 space-y-2">
          <div className="flex justify-between items-center text-[11px] font-black text-cyan-300 uppercase">
            <span>{isBeach ? 'Beach Pair (2v2)' : 'Court Rotation (Z1–Z6)'} — Tap Player</span>
            {currentServer && <span className="text-emerald-300">Server: {currentServer}</span>}
          </div>
          <div className={`grid gap-2 ${isBeach ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {rotation.slice(0, isBeach ? 2 : 6).map((nm, idx) => {
              const isFront = !isBeach && (idx === 1 || idx === 2 || idx === 3);
              const isServer = nm === currentServer && state.servingTeam === selectedTeamName;
              return (
                <button
                  key={`${nm}-${idx}`}
                  type="button"
                  onClick={() => setActor(actor === nm ? '' : nm)}
                  className={`min-h-[54px] p-2 rounded-xl border text-center transition-all ${
                    actor === nm
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-black'
                      : isServer
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400'
                      : 'bg-slate-950 text-white border-slate-800 hover:border-cyan-500/50'
                  }`}
                >
                  <div className="text-[10px] opacity-80">
                    Z{idx + 1} {!isBeach ? (isFront ? '• Front' : '• Back') : ''}{isServer ? ' • SERVE' : ''}
                  </div>
                  <div className="text-xs font-bold truncate">{nm}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
          <div className="flex gap-1.5">
            {(['DIG', 'ASSIST'] as const).map((st) => (
              <button
                key={st}
                type="button"
                disabled={busy || isFinalized}
                onClick={() =>
                  onSendEvent({
                    eventType: st,
                    teamName: selectedTeamName,
                    actorName: actor || selectedTeamName,
                    commentary: `${st} by ${actor || selectedTeamName}.`,
                  })
                }
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 font-bold text-[11px] disabled:opacity-40"
              >
                + {st}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setHelpOpen((v) => !v)} className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold inline-flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" /> FIVB ?
            </button>
            <button type="button" onClick={() => setIssueOpen((v) => !v)} className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-rose-300 font-bold inline-flex items-center gap-1">
              <LifeBuoy className="w-3.5 h-3.5" /> Report Issue
            </button>
          </div>
        </div>

        {helpOpen && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1.5 text-[11px]">
            <div className="flex justify-between items-center">
              <span className="font-black text-cyan-300">FIVB Quick Rules</span>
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
                <li><strong>Sets:</strong> Best of 5 (25 win-by-2 no cap; 5th set to 15, switch ends at 8).</li>
                <li><strong>Subs &amp; Libero:</strong> 6 subs/set (starter re-enters once for same sub). Libero back-row only, rally required between swaps.</li>
                <li><strong>Beach 2v2:</strong> Sets to 21/21/15, switch every 7/5, TTO at combined 21, no subs/libero.</li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                <li><strong>செட்:</strong> 5-ல் 3 (25 புள்ளிகள், 2 வித்தியாசம்; 5-வது செட் 15, 8-ல் இடம் மாற்றம்).</li>
                <li><strong>மாற்றம் &amp; லிபரோ:</strong> செட்டுக்கு 6 மாற்றம். லிபரோ பின் வரிசையில் மட்டுமே (சர்வ்/பிளாக் தடை).</li>
                <li><strong>பீச் 2v2:</strong> 21/21/15 புள்ளி, 7/5-ல் இடம் மாற்றம், 21-ல் TTO, மாற்று வீரர் இல்லை.</li>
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
              placeholder="Describe scoring/rotation issue (live state auto-attaches)..."
              className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.post(`/matches/${match.id}/support-issue`, { summary: issueText || 'Volleyball console issue', category: 'VOLLEYBALL_CONSOLE' });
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

      {/* Point & Rally Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[match.team1Name, match.team2Name].map((team) => (
          <div key={team} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="font-black text-sm text-white truncate">{team}</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'POINT', teamName: team, actorName: actor || team, value: 1, commentary: `Point for ${team}${actor ? ` (${actor})` : ''}!` })} className="touch-target py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40">
                +1 RALLY POINT
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'ACE', teamName: team, actorName: actor || team, value: 1, payload: { isAce: true }, commentary: `SERVICE ACE by ${actor || team}!` })} className="touch-target py-3 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs disabled:opacity-40">
                ⚡ Service Ace
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'ATTACK_KILL', teamName: team, actorName: actor || team, value: 1, payload: { isAttack: true }, commentary: `Attack Kill by ${actor || team}!` })} className="touch-target py-2.5 bg-slate-800 text-cyan-300 font-bold rounded-xl text-xs disabled:opacity-40">
                Attack Kill
              </button>
              <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'BLOCK', teamName: team, actorName: actor || team, value: 1, payload: { isBlock: true }, commentary: `Block Point by ${actor || team}!` })} className="touch-target py-2.5 bg-slate-800 text-amber-300 font-bold rounded-xl text-xs disabled:opacity-40">
                Block Point
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Phase 3: Officials Panel */}
      <VolleyballOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        selectedTeamName={selectedTeamName}
        actor={actor}
        onSendEvent={onSendEvent}
      />

      {/* Substitution & Libero Bottom Sheet */}
      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Volleyball Change (${selectedTeamName}) • ${subsUsed}/${maxSubs}`}
        subtitle="Libero swap is unlimited (back-row only, completed rally required between swaps)"
        footer={
          <button
            type="button"
            disabled={!subOff || !subOn || busy}
            onClick={() => {
              const evType = isLibero ? 'LIBERO_REPLACE' : 'SUBSTITUTION';
              onSendEvent({
                eventType: evType,
                teamName: selectedTeamName,
                actorName: subOff,
                secondaryActorName: subOn,
                payload: { playerOff: subOff, playerOn: subOn },
                commentary: `${selectedTeamName} ${isLibero ? 'Libero replacement' : 'substitution'}: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-emerald-500 text-slate-950 font-black text-xs disabled:opacity-40"
          >
            Apply {isLibero ? 'Libero Replacement' : 'Substitution'}
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="touch-target flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
            <span className="font-bold text-amber-300 inline-flex items-center gap-2">
              <Shield className="w-4 h-4" /> Libero Back-Row Replacement
            </span>
            <input type="checkbox" checked={isLibero} onChange={(e) => setIsLibero(e.target.checked)} className="w-4 h-4 accent-amber-400" />
          </label>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Outgoing Player (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select player leaving court --</option>
              {rotation.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">{isLibero ? 'Libero Entering (ON)' : 'Substitute Entering (ON)'}</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select replacement --</option>
              {bench.map((p) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
