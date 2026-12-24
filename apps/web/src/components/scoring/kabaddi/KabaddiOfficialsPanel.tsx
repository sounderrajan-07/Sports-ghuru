import React, { useState } from 'react';
import { Clock, ShieldAlert, Eye, Trophy, CheckCircle2, XCircle, Ban, AlertTriangle } from 'lucide-react';
import { api } from '../../../lib/api.js';

interface KabaddiOfficialsPanelProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

type PanelTab = 'timeouts' | 'cards' | 'review' | 'shootout';

export const KabaddiOfficialsPanel: React.FC<KabaddiOfficialsPanelProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [tab, setTab] = useState<PanelTab>('timeouts');

  // Card state
  const [cardSide, setCardSide] = useState<'team1' | 'team2'>('team1');
  const [cardPlayer, setCardPlayer] = useState('');
  const [cardColor, setCardColor] = useState<'GREEN' | 'YELLOW' | 'RED'>('YELLOW');
  const [cardReason, setCardReason] = useState('');

  // Review state
  const [reviewSide, setReviewSide] = useState<'team1' | 'team2'>('team1');
  const [reviewOutcome, setReviewOutcome] = useState<'SUCCESSFUL' | 'UNSUCCESSFUL' | 'RETAINED'>('SUCCESSFUL');
  const [reviewReason, setReviewReason] = useState('');

  // Shootout / Golden Raid state
  const [soSide, setSoSide] = useState<'team1' | 'team2'>('team1');
  const [soRaider, setSoRaider] = useState('');
  const [soPoints, setSoPoints] = useState(1);
  const [goldenTossWinner, setGoldenTossWinner] = useState(match.team1Name);

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const t1State = state.team1 || {};
  const t2State = state.team2 || {};

  const maxTo = Number(rules.maxTeamTimeouts ?? 1);
  const toSeconds = Number(rules.timeoutSeconds ?? 90);
  const reviewEnabled = Boolean(rules.reviewEnabled ?? true);
  const leagueMode = String(state.leaguePointsMode || rules.leaguePointsMode || 'PKL12_2_0');
  const leagueLabel =
    leagueMode === 'CLASSIC_5_3_1_0' ? 'Classic: Win 5 / Tie 3 / Close Loss 1' : 'PKL12: Win 2 / Loss 0';
  const shootoutLimit = Number(rules.shootoutRaidsPerTeam ?? 5);

  const cardHistory: any[] = Array.isArray(state.cardHistory) ? state.cardHistory : [];
  const reviewHistory: any[] = Array.isArray(state.reviewHistory) ? state.reviewHistory : [];

  const getTeamName = (s: 'team1' | 'team2') => (s === 'team1' ? match.team1Name : match.team2Name);
  const getRoster = (s: 'team1' | 'team2') => (s === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries);
  const getTeamState = (s: 'team1' | 'team2') => (s === 'team1' ? t1State : t2State);

  const syncTimeoutClock = async (action: 'START_TIMEOUT_CLOCK' | 'STOP_TIMEOUT_CLOCK') => {
    if (!match?.id) return;
    await api.post(`/matches/${match.id}/clocks`, { action, durationSeconds: toSeconds }).catch(() => {});
  };

  const handleTeamTimeout = (side: 'team1' | 'team2') => {
    const teamName = getTeamName(side);
    onSendEvent({
      eventType: 'TIMEOUT',
      teamName,
      actorName: teamName,
      payload: { durationSeconds: toSeconds, active: true },
      commentary: `Team time-out (${toSeconds}s) called by ${teamName}.`,
    });
    void syncTimeoutClock('START_TIMEOUT_CLOCK');
  };

  const handleOfficialTimeout = () => {
    onSendEvent({
      eventType: 'OFFICIAL_TIMEOUT',
      teamName: match.team1Name,
      actorName: 'Referee',
      payload: { active: true, reason: 'Official stoppage / injury check' },
      commentary: 'Official time-out called by referee.',
    });
    void syncTimeoutClock('START_TIMEOUT_CLOCK');
  };

  const handleEndTimeout = () => {
    onSendEvent({
      eventType: 'TIMEOUT_END',
      teamName: match.team1Name,
      actorName: 'Referee',
      payload: { active: false },
      commentary: 'Time-out ended. Play ready to resume.',
    });
    void syncTimeoutClock('STOP_TIMEOUT_CLOCK');
  };

  const handleIssueCard = () => {
    if (!cardPlayer) return;
    const teamName = getTeamName(cardSide);
    const dur = cardColor === 'YELLOW' ? 120 : 0;
    onSendEvent({
      eventType: 'CARD',
      teamName,
      actorName: cardPlayer,
      payload: {
        playerName: cardPlayer,
        cardColor,
        reason: cardReason.trim() || `${cardColor} card infringement`,
        durationSeconds: dur,
      },
      commentary: `${cardColor} card issued to ${cardPlayer} (${teamName})${cardReason.trim() ? `: ${cardReason.trim()}` : ''}.`,
    });
    setCardReason('');
    setCardPlayer('');
  };

  const handleReleaseCard = (teamName: string, playerName: string) => {
    onSendEvent({
      eventType: 'CARD_RELEASE',
      teamName,
      actorName: playerName,
      payload: { playerName },
      commentary: `${playerName} (${teamName}) yellow-card suspension completed.`,
    });
  };

  const handleSubmitReview = () => {
    const teamName = getTeamName(reviewSide);
    onSendEvent({
      eventType: 'REVIEW',
      teamName,
      actorName: teamName,
      payload: {
        outcome: reviewOutcome,
        reason: reviewReason.trim() || 'Captain review of raid decision',
        decision:
          reviewOutcome === 'UNSUCCESSFUL'
            ? 'Unsuccessful — Review Lost'
            : reviewOutcome === 'SUCCESSFUL'
            ? 'Successful — Review Retained'
            : 'Inconclusive — Review Retained',
      },
      commentary: `${teamName} review (${reviewOutcome}): ${reviewReason.trim() || 'Raid decision checked'}.`,
    });
    setReviewReason('');
  };

  const handleShootoutRaid = () => {
    const teamName = getTeamName(soSide);
    const raiderName = soRaider || `${teamName} Raider`;
    onSendEvent({
      eventType: 'SHOOTOUT_RAID',
      teamName,
      actorName: raiderName,
      value: soPoints,
      payload: { points: soPoints },
      commentary: `5-Raid Shootout: ${raiderName} (${teamName}) scored ${soPoints} pt(s).`,
    });
    setSoRaider('');
  };

  const handleGoldenRaid = (withTossFallback: boolean) => {
    const teamName = getTeamName(soSide);
    const raiderName = soRaider || `${teamName} Raider`;
    const pts = withTossFallback ? 0 : soPoints;
    onSendEvent({
      eventType: 'GOLDEN_RAID',
      teamName,
      actorName: raiderName,
      value: pts,
      payload: {
        points: pts,
        ...(withTossFallback ? { tossWinner: goldenTossWinner } : {}),
      },
      commentary: withTossFallback
        ? `Golden Raid ended tied — fresh toss awarded match to ${goldenTossWinner}!`
        : `Golden Raid: ${raiderName} (${teamName}) scored ${pts} pt(s)!`,
    });
    setSoRaider('');
  };

  const soTeamState = getTeamState(soSide);
  const usedSoRaiders: string[] = Array.isArray(soTeamState.shootoutRaiders) ? soTeamState.shootoutRaiders : [];
  const soRoster = getRoster(soSide);

  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'timeouts', label: 'Timeouts', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'cards', label: 'Cards', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'review', label: 'Review', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'shootout', label: 'Tie-Breaker', icon: <Trophy className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-white uppercase tracking-wide">
          Officials, Stoppages & Tie-Breaker
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold text-[11px]">
          {leagueLabel}
        </span>
      </div>

      {/* Tab Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 border transition-colors ${
              tab === t.id
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {/* TIMEOUTS */}
      {tab === 'timeouts' && (
        <div className="space-y-3">
          {state.timeoutActive && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Time-out Active — Match Clock Paused
              </span>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={handleEndTimeout}
                className="min-h-[36px] px-3 rounded-lg bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
              >
                End Timeout
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = getTeamName(side);
              const ts = getTeamState(side);
              const used = Number(ts.timeoutsUsed ?? 0);
              const rem = Math.max(0, maxTo - used);
              return (
                <div key={side} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-white truncate">{nm}</div>
                    <div className="text-[11px] text-slate-400">
                      Team Time-outs: <strong className={rem > 0 ? 'text-emerald-400' : 'text-rose-400'}>{rem}/{maxTo} left</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || isFinalized || rem <= 0}
                    onClick={() => handleTeamTimeout(side)}
                    className="min-h-[42px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black shrink-0 disabled:opacity-40"
                  >
                    {toSeconds}s TO
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={handleOfficialTimeout}
              className="min-h-[42px] px-3.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-200 font-black disabled:opacity-40"
            >
              Official Time-out (Injury / Stoppage)
            </button>
            {!state.timeoutActive && (
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={handleEndTimeout}
                className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40"
              >
                Resume Play
              </button>
            )}
          </div>
        </div>
      )}

      {/* CARDS & DISCIPLINE */}
      {tab === 'cards' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex gap-1.5">
              {(['team1', 'team2'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setCardSide(side);
                    setCardPlayer('');
                  }}
                  className={`flex-1 min-h-[40px] px-2 rounded-xl font-bold border truncate ${
                    cardSide === side
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {getTeamName(side)}
                </button>
              ))}
            </div>
            <select
              value={cardPlayer}
              onChange={(e) => setCardPlayer(e.target.value)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="">-- Select player --</option>
              {getRoster(cardSide).map((p) => (
                <option key={p.playerName} value={p.playerName}>{p.playerName}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([
              { c: 'GREEN', label: 'Green Warning', cls: 'bg-emerald-500/20 border-emerald-500 text-emerald-300' },
              { c: 'YELLOW', label: 'Yellow (2m Out)', cls: 'bg-amber-500/20 border-amber-400 text-amber-300' },
              { c: 'RED', label: 'Red (DQ)', cls: 'bg-rose-500/20 border-rose-500 text-rose-300' },
            ] as const).map(({ c, label, cls }) => (
              <button
                key={c}
                type="button"
                onClick={() => setCardColor(c)}
                className={`min-h-[40px] rounded-xl border font-black text-[11px] ${
                  cardColor === c ? cls : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              placeholder="Reason (e.g., dangerous tackle, dissent)..."
              className="flex-1 min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            />
            <button
              type="button"
              disabled={busy || isFinalized || !cardPlayer}
              onClick={handleIssueCard}
              className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white font-black disabled:opacity-40"
            >
              Issue
            </button>
          </div>

          {/* Active Suspensions / DQ */}
          {(['team1', 'team2'] as const).some(
            (s) => (getTeamState(s).suspendedPlayers?.length || 0) > 0 || (getTeamState(s).disqualifiedPlayers?.length || 0) > 0
          ) && (
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              {(['team1', 'team2'] as const).map((s) => {
                const nm = getTeamName(s);
                const susp: string[] = getTeamState(s).suspendedPlayers || [];
                const dq: string[] = getTeamState(s).disqualifiedPlayers || [];
                return (
                  <React.Fragment key={s}>
                    {susp.map((p) => (
                      <div key={`${s}-y-${p}`} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-950/30 border border-amber-500/30">
                        <span className="text-amber-200 font-bold">YELLOW SUSPENDED: {p} ({nm})</span>
                        <button
                          type="button"
                          disabled={busy || isFinalized}
                          onClick={() => handleReleaseCard(nm, p)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[11px]"
                        >
                          Release
                        </button>
                      </div>
                    ))}
                    {dq.map((p) => (
                      <div key={`${s}-r-${p}`} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-rose-950/30 border border-rose-500/30">
                        <span className="text-rose-200 font-bold inline-flex items-center gap-1">
                          <Ban className="w-3.5 h-3.5" /> RED DQ (No Replacement): {p} ({nm})
                        </span>
                      </div>
                    ))}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {cardHistory.length > 0 && (
            <div className="text-[11px] text-slate-400 space-y-1 pt-1">
              {cardHistory.slice(-4).reverse().map((ch, i) => (
                <div key={i} className="truncate">
                  <strong className="text-slate-200">{ch.cardColor}</strong> • {ch.playerName} ({ch.teamName}) — {ch.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVIEW / REFERRAL */}
      {tab === 'review' && (
        <div className="space-y-3">
          {!reviewEnabled ? (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 font-bold">
              Captain Review / Referral is disabled for this match preset.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(['team1', 'team2'] as const).map((side) => {
                  const nm = getTeamName(side);
                  const left = Number(getTeamState(side).reviewsLeft ?? rules.reviewsPerHalf ?? 1);
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setReviewSide(side)}
                      className={`p-2.5 rounded-xl border text-left ${
                        reviewSide === side ? 'bg-cyan-500/20 border-cyan-400' : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="font-black text-white truncate">{nm}</div>
                      <div className="text-[11px] text-cyan-300 font-bold">{left} review(s) left this half</div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([
                  { o: 'SUCCESSFUL', label: 'Successful (Retain)', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
                  { o: 'RETAINED', label: 'Retained', icon: <Eye className="w-3.5 h-3.5" /> },
                  { o: 'UNSUCCESSFUL', label: 'Lost', icon: <XCircle className="w-3.5 h-3.5" /> },
                ] as const).map(({ o, label, icon }) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setReviewOutcome(o)}
                    className={`min-h-[40px] px-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 text-[11px] ${
                      reviewOutcome === o
                        ? o === 'UNSUCCESSFUL'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  placeholder="Review reason (e.g., bonus line foot check)..."
                  className="flex-1 min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
                />
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={handleSubmitReview}
                  className="min-h-[40px] px-4 rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  Log Review
                </button>
              </div>
            </>
          )}

          {reviewHistory.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-slate-800 text-[11px] text-slate-300">
              {reviewHistory.slice(-4).reverse().map((r, i) => (
                <div key={i}>
                  <strong>{r.teamName}</strong>: {r.outcome} — {r.reason} ({r.retained ? 'Retained' : 'Lost'})
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PKL12 TIE-BREAKER: 5-RAID SHOOTOUT + GOLDEN RAID */}
      {tab === 'shootout' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = getTeamName(side);
              const ts = getTeamState(side);
              return (
                <div key={side} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-black text-white truncate">{nm}</div>
                  <div className="text-lg font-black text-amber-300 tabular-nums">{ts.shootoutScore ?? 0}</div>
                  <div className="text-[11px] text-slate-400">
                    Raids: {ts.shootoutRaids ?? 0}/{shootoutLimit}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-400">
            PKL12 rules: 5 different nominated raiders alternating, baulk = bonus line, no outs/revivals. Still tied → Golden Raid (then fresh toss).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex gap-1.5">
              {(['team1', 'team2'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSoSide(side);
                    setSoRaider('');
                  }}
                  className={`flex-1 min-h-[40px] px-2 rounded-xl font-bold border truncate ${
                    soSide === side ? 'bg-amber-400 text-slate-950 border-amber-300 font-black' : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {getTeamName(side)}
                </button>
              ))}
            </div>
            <select
              value={soRaider}
              onChange={(e) => setSoRaider(e.target.value)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="">-- Nominate Raider --</option>
              {soRoster.map((p) => {
                const used = usedSoRaiders.includes(p.playerName);
                return (
                  <option key={p.playerName} value={p.playerName} disabled={used}>
                    {p.playerName}{used ? ' (Used)' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-300 font-bold">Points:</span>
            {[0, 1, 2, 3, 4, 5].map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setSoPoints(pt)}
                className={`min-h-[36px] min-w-[36px] rounded-lg font-black border ${
                  soPoints === pt ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {pt}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={handleShootoutRaid}
              className="min-h-[42px] rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
            >
              Log Shootout Raid
            </button>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => handleGoldenRaid(false)}
              className="min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 font-black disabled:opacity-40"
            >
              Log Golden Raid
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-400 font-bold">Golden Raid still 0-0? Toss winner:</span>
            <select
              value={goldenTossWinner}
              onChange={(e) => setGoldenTossWinner(e.target.value)}
              className="min-h-[36px] bg-slate-950 border border-slate-700 rounded-lg px-2 text-white text-[11px]"
            >
              <option value={match.team1Name}>{match.team1Name}</option>
              <option value={match.team2Name}>{match.team2Name}</option>
            </select>
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => handleGoldenRaid(true)}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 border border-slate-600 text-amber-300 font-black text-[11px] disabled:opacity-40"
            >
              Decide by Toss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
