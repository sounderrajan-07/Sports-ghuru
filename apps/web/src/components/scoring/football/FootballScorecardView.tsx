import React, { useMemo, useState } from 'react';
import { Award, Flame, Share2, Shield, Sparkles, Trophy, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';

interface FootballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

function TeamBadge({ name, logoUrl, accent }: { name: string; logoUrl?: string | null; accent: string }) {
  const initials = String(name || 'FC')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name}
        className="w-10 h-10 rounded-xl object-cover border border-slate-700 bg-slate-900 shrink-0"
      />
    );
  }
  return (
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs border shrink-0 ${accent}`}>
      {initials || 'FC'}
    </div>
  );
}

export const FootballScorecardView: React.FC<FootballScorecardViewProps> = ({ match, activeEvents }) => {
  const [commLang, setCommLang] = useState<'en' | 'ta'>('en');
  const [posterOpen, setPosterOpen] = useState(false);

  const state = match?.state || {};
  const timeline: any[] = Array.isArray(state.timeline) ? state.timeline : [];
  const t1 = state.team1 || {};
  const t2 = state.team2 || {};
  const so = state.penaltyShootout;
  const milestones: any[] = Array.isArray(state.milestones) ? state.milestones : [];

  const playerRows = useMemo<Array<Record<string, any>>>(() => {
    const raw = (match?.playerStats || {}) as Record<string, Record<string, any>>;
    return Object.entries(raw)
      .map(([playerName, s]) => ({ playerName, ...s }) as Record<string, any>)
      .sort((a, b) => Number(b.potmScore || 0) - Number(a.potmScore || 0));
  }, [match?.playerStats]);

  // BUG FIX: Only include GOAL / PENALTY_GOAL / OWN_GOAL, attributed to the BENEFITING team!
  const goalsForTeam = (team: string) =>
    timeline.filter((ev: any) => {
      if (!['GOAL', 'PENALTY_GOAL', 'OWN_GOAL'].includes(ev.type)) return false;
      if (ev.benefitingTeam) return ev.benefitingTeam === team;
      if (ev.type === 'OWN_GOAL') return ev.team !== team;
      return ev.team === team;
    });

  const cardsAndSubs = activeEvents.filter((e) =>
    ['YELLOW_CARD', 'SECOND_YELLOW', 'RED_CARD', 'SUBSTITUTION', 'OWN_GOAL', 'PENALTY_GOAL', 'GOAL_DISALLOWED', 'VAR_CHECK'].includes(
      e.eventType
    )
  );

  return (
    <div className="space-y-5">
      {match?.id && (
        <ServerClockBanner matchId={match.id} sport="Football" readOnly />
      )}

      {/* Header + Logos + Poster Trigger */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-white text-base">Match Summary &amp; Goalscorers</h2>
            <p className="text-[11px] text-slate-400">
              {match.format || 'Pro 11v11'} • {state.period || match.status}
              {so && (so.team1Kicks > 0 || so.team2Kicks > 0) ? ` • Penalties: ${so.team1}-${so.team2}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" /> Match Poster
          </button>
        </div>

        {/* Team Logo Score Strip */}
        <div className="grid grid-cols-3 items-center gap-2 bg-slate-950 border border-slate-800 rounded-2xl p-3">
          <div className="flex items-center gap-2 min-w-0">
            <TeamBadge
              name={match.team1Name}
              logoUrl={match.team1LogoUrl}
              accent="bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
            />
            <span className="text-xs font-black text-white truncate">{match.team1Name}</span>
          </div>
          <div className="text-center">
            <div className="text-2xl sm:text-3xl font-black tabular-nums text-white">
              <span className="text-emerald-400">{state.team1Goals ?? 0}</span>
              <span className="text-slate-600 mx-1.5">-</span>
              <span className="text-amber-400">{state.team2Goals ?? 0}</span>
            </div>
            {so && (so.team1Kicks > 0 || so.team2Kicks > 0) && (
              <div className="text-[10px] font-bold text-amber-300 tabular-nums">
                Pens: ({so.team1} - {so.team2})
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 min-w-0 text-right">
            <span className="text-xs font-black text-white truncate">{match.team2Name}</span>
            <TeamBadge
              name={match.team2Name}
              logoUrl={match.team2LogoUrl}
              accent="bg-amber-500/20 border-amber-500/40 text-amber-300"
            />
          </div>
        </div>

        {/* Goalscorers per Team (BUG FIXED: no subs, own goals attributed to benefiting team!) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[match.team1Name, match.team2Name].map((team) => {
            const teamGoals = goalsForTeam(team);
            const shots = activeEvents.filter((e) => e.teamName === team && e.eventType === 'SHOT_ON_TARGET').length;
            const yellows = activeEvents.filter((e) => e.teamName === team && e.eventType === 'YELLOW_CARD').length;
            const reds = activeEvents.filter(
              (e) => e.teamName === team && (e.eventType === 'RED_CARD' || e.eventType === 'SECOND_YELLOW')
            ).length;

            return (
              <div key={team} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-black text-sm text-emerald-400 truncate">{team}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 shrink-0">
                    <span>SOT: <strong className="text-white">{shots}</strong></span>
                    <span>🟨 {yellows}</span>
                    <span>🟥 {reds}</span>
                  </div>
                </div>

                {teamGoals.length === 0 ? (
                  <p className="text-xs text-slate-500">No goals recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {teamGoals.map((ev: any, idx: number) => (
                      <div key={idx} className="text-xs text-white flex items-center justify-between py-1 border-b border-slate-900 last:border-0 gap-2">
                        <span className="min-w-0 truncate">
                          ⚽ <strong>{ev.player || team}</strong>
                          {ev.type === 'OWN_GOAL' && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-black">OG</span>
                          )}
                          {ev.type === 'PENALTY_GOAL' && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[9px] font-black">P</span>
                          )}
                          {ev.goalType === 'HEADER' && (
                            <span className="ml-1 text-[10px] text-slate-400">(Header)</span>
                          )}
                          {ev.goalType === 'FREE_KICK' && (
                            <span className="ml-1 text-[10px] text-cyan-300">(FK)</span>
                          )}
                          {ev.assist ? ` (ast: ${ev.assist})` : ''}
                        </span>
                        <span className="font-black text-amber-400 tabular-nums shrink-0">{ev.minute || ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Milestone Badges */}
      {milestones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {milestones.map((m, i) => (
            <div
              key={`${m.type}-${m.playerName}-${i}`}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {m.type === 'HAT_TRICK'
                ? `HAT-TRICK: ${m.playerName} (${m.value} Goals)`
                : m.type === 'BRACE'
                ? `BRACE: ${m.playerName} (2 Goals)`
                : m.type === 'CLEAN_SHEET'
                ? `CLEAN SHEET: ${m.playerName}`
                : `PERFECT PENALTY RECORD: ${m.playerName} (${m.value}/${m.value})`}
            </div>
          ))}
        </div>
      )}

      {/* Top Scorer / Playmaker / POTM Spotlight */}
      {(state.topScorer || state.topPlaymaker || state.potmPlayer) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {state.topScorer && (
            <div className="bg-brand-card border border-emerald-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-emerald-400 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> Golden Boot (Match)
              </div>
              <div className="font-black text-white text-sm truncate">{state.topScorer.playerName}</div>
              <div className="text-slate-300">{state.topScorer.goals} Goal(s)</div>
            </div>
          )}
          {state.topPlaymaker && (
            <div className="bg-brand-card border border-cyan-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-cyan-400 inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" /> Playmaker (Match)
              </div>
              <div className="font-black text-white text-sm truncate">{state.topPlaymaker.playerName}</div>
              <div className="text-slate-300">{state.topPlaymaker.assists} Assist(s)</div>
            </div>
          )}
          {state.potmPlayer && (
            <div className="bg-brand-card border border-amber-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-amber-400 inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> POTM Leader
              </div>
              <div className="font-black text-white text-sm truncate">{state.potmPlayer.playerName}</div>
              <div className="text-slate-300">Score: <strong className="text-amber-300">{state.potmPlayer.potmScore}</strong></div>
            </div>
          )}
        </div>
      )}

      {/* Tracked Team Stats Comparison (no fake possession!) */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
        <h3 className="font-black text-white text-sm">Tracked Match Statistics</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[
            { label: 'Shots', a: t1.shots ?? 0, b: t2.shots ?? 0 },
            { label: 'On Target', a: t1.shotsOnTarget ?? 0, b: t2.shotsOnTarget ?? 0 },
            { label: 'Corners', a: t1.corners ?? 0, b: t2.corners ?? 0 },
            { label: 'Free Kicks', a: t1.freeKicks ?? 0, b: t2.freeKicks ?? 0 },
            { label: 'Offsides', a: t1.offsides ?? 0, b: t2.offsides ?? 0 },
            { label: 'Fouls', a: t1.fouls ?? 0, b: t2.fouls ?? 0 },
            { label: 'Saves', a: t1.saves ?? 0, b: t2.saves ?? 0 },
            { label: 'Subs Used', a: t1.subsUsed ?? 0, b: t2.subsUsed ?? 0 },
          ].map((row) => (
            <div key={row.label} className="bg-slate-950 border border-slate-800 rounded-xl p-2">
              <div className="text-[10px] text-slate-400 uppercase font-bold">{row.label}</div>
              <div className="font-black text-white tabular-nums mt-0.5">
                <span className="text-emerald-400">{row.a}</span> - <span className="text-amber-400">{row.b}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Player Stats Table */}
      {playerRows.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <h3 className="font-black text-white text-sm flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" /> Player Statistics
          </h3>
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[600px] text-left text-[11px]">
              <thead className="text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-2">Player</th>
                  <th className="py-2 px-1.5 text-right">G</th>
                  <th className="py-2 px-1.5 text-right">A</th>
                  <th className="py-2 px-1.5 text-right">Pen</th>
                  <th className="py-2 px-1.5 text-right">Sh/SOT</th>
                  <th className="py-2 px-1.5 text-right">Conv%</th>
                  <th className="py-2 px-1.5 text-right">Sav</th>
                  <th className="py-2 px-1.5 text-right">Tkl</th>
                  <th className="py-2 px-1.5 text-right">Y/R</th>
                  <th className="py-2 pl-1.5 text-right">POTM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {playerRows.map((row) => (
                  <tr key={row.playerName} className="text-slate-200">
                    <td className="py-2 pr-2 font-bold whitespace-nowrap">
                      {row.playerName}
                      {row.hatTrick && <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black">HT</span>}
                      {row.cleanSheet && <span className="ml-1 px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-black">CS</span>}
                    </td>
                    <td className="py-2 px-1.5 text-right font-black text-emerald-300 tabular-nums">{row.goals ?? 0}</td>
                    <td className="py-2 px-1.5 text-right font-bold text-cyan-300 tabular-nums">{row.assists ?? 0}</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.penaltyGoals ?? 0}/{row.penaltiesTaken ?? 0}</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.shots ?? 0}/{row.shotsOnTarget ?? 0}</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.conversionPct ?? 0}%</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.saves ?? 0}</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.tackles ?? 0}</td>
                    <td className="py-2 px-1.5 text-right tabular-nums">{row.yellowCards ?? 0}/{row.redCards ?? 0}</td>
                    <td className="py-2 pl-1.5 text-right font-black text-amber-300 tabular-nums">{row.potmScore ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Discipline, Subs & VAR Log with EN / Tamil Toggle */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-white text-sm">Discipline, Subs &amp; VAR Log</h3>
          <div className="flex gap-1">
            {(['en', 'ta'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setCommLang(l)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                  commLang === l ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {l === 'ta' ? 'தமிழ்' : 'EN'}
              </button>
            ))}
          </div>
        </div>
        {cardsAndSubs.length === 0 ? (
          <EmptyState
            title="No Cards or Substitutions"
            description="Yellow cards, red cards, VAR checks, and tactical substitutions appear here once recorded."
          />
        ) : (
          <div className="space-y-2">
            {cardsAndSubs.map((ev: any) => (
              <div key={ev.id} className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-black text-[10px] shrink-0">
                    {ev.eventType.replace(/_/g, ' ')}
                  </span>
                  <span className="text-slate-200 truncate">
                    {commLang === 'ta' && ev.commentaryTa ? ev.commentaryTa : ev.commentary}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-slate-400 shrink-0">{ev.teamName}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shareable Branded Football Match Poster Modal */}
      {posterOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 border border-blue-500/40 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                Sports Ghuru • Official Match Card
              </span>
              <button
                type="button"
                onClick={() => setPosterOpen(false)}
                aria-label="Close poster"
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center space-y-1">
              <div className="text-xs font-bold text-slate-400">{match.title || 'Football Match'}</div>
              <div className="text-[10px] uppercase font-black text-amber-300">{state.period || 'Live'}</div>
            </div>

            <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team1Name} logoUrl={match.team1LogoUrl} accent="bg-emerald-500/20 border-emerald-500/40 text-emerald-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team1Name}</span>
                <span className="text-3xl font-black text-emerald-400 tabular-nums">{state.team1Goals ?? 0}</span>
              </div>
              <span className="text-xs font-black text-slate-500">VS</span>
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team2Name} logoUrl={match.team2LogoUrl} accent="bg-amber-500/20 border-amber-500/40 text-amber-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team2Name}</span>
                <span className="text-3xl font-black text-amber-400 tabular-nums">{state.team2Goals ?? 0}</span>
              </div>
            </div>

            {milestones.length > 0 && (
              <div className="space-y-1 text-[11px] bg-slate-950/60 border border-slate-800 rounded-2xl p-3 text-amber-300 font-black">
                {milestones.slice(0, 3).map((m, idx) => (
                  <div key={idx}>
                    ★ {m.type.replace(/_/g, ' ')}: {m.playerName}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
            >
              Print / Save Poster Card
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
