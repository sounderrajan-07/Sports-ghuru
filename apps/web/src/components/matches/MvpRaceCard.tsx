import React, { useMemo, useState } from 'react';
import {
  extractCricketMvpRaceFromMatch,
  MVP_FORMULA_VERSION,
  type MvpPlayerResult,
} from '@sports-ghuru/shared';
import { BottomSheet } from '../ui/BottomSheet.js';
import { Award, ChevronRight, Lock, Sparkles } from 'lucide-react';

interface MvpRaceCardProps {
  match: any;
  onSharePersonalCard?: (player: MvpPlayerResult) => void;
}

export const MvpRaceCard: React.FC<MvpRaceCardProps> = ({ match, onSharePersonalCard }) => {
  const [selected, setSelected] = useState<MvpPlayerResult | null>(null);
  const [lang, setLang] = useState<'en' | 'ta'>('en');

  const race = useMemo(() => {
    if (!match || match.sport !== 'Cricket') return [];
    return extractCricketMvpRaceFromMatch(match);
  }, [match]);

  if (!match || match.sport !== 'Cricket') return null;

  const isLive = String(match.status || '').toUpperCase() === 'LIVE';
  const top5 = race.slice(0, 5);
  const leader = top5[0] || null;

  return (
    <section className="rounded-2xl bg-slate-900 border border-amber-500/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-300 shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white truncate">
              {isLive ? 'MVP race — points update every ball' : 'Match MVP & points breakdown'}
            </h3>
            <p className="text-[11px] text-slate-400">
              1 run = 1 pt · 1 wicket = 10 pts · <span className="text-slate-300 font-semibold">{MVP_FORMULA_VERSION}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
            className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-bold text-slate-300"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>
        </div>
      </div>

      {!leader ? (
        <div className="px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
          MVP race starts at first ball. Every run, boundary, wicket and catch shows exact points here.
        </div>
      ) : (
        <div className="space-y-1.5">
          {top5.map((p) => (
            <button
              key={`${p.playerName}-${p.teamName}`}
              type="button"
              onClick={() => setSelected(p)}
              className={`w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                p.rank === 1
                  ? 'bg-amber-500/10 border-amber-400/40 hover:border-amber-300'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 tabular-nums ${
                    p.rank === 1 ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {p.rank}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">{p.playerName}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {p.teamName} · {p.shortSummary}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-base font-black text-emerald-300 tabular-nums">{p.totalPoints}</span>
                <span className="text-[10px] text-slate-400">pts</span>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* One-tap transparent Breakdown Bottom Sheet */}
      <BottomSheet
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.playerName} — MVP breakdown` : 'MVP breakdown'}
        subtitle={selected ? `${selected.teamName} · Rank #${selected.rank} · ${MVP_FORMULA_VERSION}` : ''}
      >
        {selected && (
          <div className="space-y-3 text-xs pb-2">
            <div className="divide-y divide-slate-800 rounded-xl bg-slate-950 border border-slate-800 px-3">
              {selected.breakdown.length === 0 ? (
                <div className="py-3 text-slate-400">No scoring points recorded yet.</div>
              ) : (
                selected.breakdown.map((line) => (
                  <div key={line.key} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-200 font-semibold">
                      {lang === 'ta' ? line.labelTa : line.label}
                    </span>
                    <span
                      className={`font-black tabular-nums ${
                        line.points < 0 ? 'text-rose-400' : 'text-emerald-300'
                      }`}
                    >
                      {line.points > 0 ? `+${line.points}` : line.points}
                    </span>
                  </div>
                ))
              )}
              <div className="py-3 flex items-center justify-between gap-2 text-sm">
                <span className="font-black text-white">Total</span>
                <span className="font-black text-amber-300 tabular-nums">{selected.totalPoints} points</span>
              </div>
            </div>

            {selected.tieBreakReason && (
              <div className="px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-200 font-semibold">
                {selected.tieBreakReason}
              </div>
            )}

            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Formula locked at first ball ({MVP_FORMULA_VERSION}) — old matches never recalculate.</span>
            </div>

            {onSharePersonalCard && (
              <button
                type="button"
                onClick={() => {
                  const p = selected;
                  setSelected(null);
                  onSharePersonalCard(p);
                }}
                className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Share {selected.playerName}&apos;s player card
              </button>
            )}
          </div>
        )}
      </BottomSheet>
    </section>
  );
};
