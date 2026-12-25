import React, { useState } from 'react';
import { Award, Printer, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { generateBilingualEventCommentary } from '@sports-ghuru/shared';

interface AthleticsScorecardViewProps {
  match: any;
}

export const AthleticsScorecardView: React.FC<AthleticsScorecardViewProps> = ({ match }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showPoster, setShowPoster] = useState(false);

  const state = match?.state || {};
  const track: any[] = Array.isArray(state.sortedTrack) ? state.sortedTrack : [];
  const field: any[] = Array.isArray(state.fieldPlacings) ? state.fieldPlacings : [];
  const vertical: any[] = Array.isArray(state.verticalPlacings?.standings) ? state.verticalPlacings.standings : [];
  const records: any[] = Array.isArray(state.records) ? state.records : [];
  const events: any[] = Array.isArray(match?.events) ? [...match.events].filter((e) => !e.isReverted).slice(-12).reverse() : [];

  if (track.length === 0 && field.length === 0 && vertical.length === 0) {
    return (
      <EmptyState
        title="Athletics Meet Results Pending"
        description="Track times, field trials, vertical countback, and records populate as officials enter marks."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-black text-emerald-300 uppercase">
          {state.presetKey || 'WA_SENIOR'} • Wind Limit +{state.windMaxLegal ?? 2.0} m/s
        </span>
        <button type="button" onClick={() => setShowPoster(true)} className="min-h-[34px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black inline-flex items-center gap-1">
          <Printer className="w-3.5 h-3.5" /> Results Poster
        </button>
      </div>

      {records.length > 0 && (
        <div className="bg-brand-card border border-amber-500/40 rounded-2xl p-4 flex flex-wrap gap-2 text-xs">
          <Award className="w-4 h-4 text-amber-400 shrink-0" />
          {records.map((r, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 font-black">
              {r.type}: {r.athleteName} ({r.mark})
            </span>
          ))}
        </div>
      )}

      {track.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">Track Results</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Place</th>
                  <th className="px-4 py-2.5">Athlete</th>
                  <th className="px-3 py-2.5 text-center">Time</th>
                  <th className="px-3 py-2.5 text-center">Wind</th>
                  <th className="px-3 py-2.5 text-center">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {track.map((r, idx) => (
                  <tr key={`${r.athleteName}-${idx}`}>
                    <td className="px-4 py-2.5 font-black text-emerald-400">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-bold text-white">{r.athleteName}</td>
                    <td className="px-3 py-2.5 text-center font-black tabular-nums">{r.timeSeconds?.toFixed(2)}s{r.isHandTime ? 'h' : ''}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-300">{r.windMs != null ? `${r.windMs > 0 ? '+' : ''}${r.windMs}` : '—'}</td>
                    <td className="px-3 py-2.5 text-center">
                      {r.windAssisted && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black text-[10px]">w</span>}
                      {r.reactionWarning && <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-black text-[10px] ml-1">&lt;0.100s</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {field.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">Horizontal Field Standings</div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Place</th>
                <th className="px-4 py-2.5">Athlete</th>
                <th className="px-3 py-2.5 text-center">Best</th>
                <th className="px-3 py-2.5 text-center">Legal Best</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {field.map((r) => (
                <tr key={r.athleteName}>
                  <td className="px-4 py-2.5 font-black text-emerald-400">{r.place ?? 'NM'}</td>
                  <td className="px-4 py-2.5 font-bold text-white">{r.athleteName}</td>
                  <td className="px-3 py-2.5 text-center font-black tabular-nums">{r.bestMark != null ? `${r.bestMark.toFixed(2)}m${r.windAssistedBest ? 'w' : ''}` : 'NM'}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-cyan-300">{r.bestLegalMark != null ? `${r.bestLegalMark.toFixed(2)}m` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {vertical.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">Vertical Jump Countback</div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Place</th>
                <th className="px-4 py-2.5">Athlete</th>
                <th className="px-3 py-2.5 text-center">Best</th>
                <th className="px-3 py-2.5 text-center">Att / Fails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {vertical.map((r) => (
                <tr key={r.athleteName}>
                  <td className="px-4 py-2.5 font-black text-emerald-400">{r.place ?? 'NH'}</td>
                  <td className="px-4 py-2.5 font-bold text-white">{r.athleteName}</td>
                  <td className="px-3 py-2.5 text-center font-black tabular-nums">{r.highestCleared != null ? `${r.highestCleared.toFixed(2)}m` : 'NH'}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-300">{r.attemptsAtHighest} / {r.totalFailures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {events.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white uppercase">Recent Marks Log</h3>
            <div className="flex gap-1">
              <button type="button" onClick={() => setLang('en')} className={`px-2 py-0.5 rounded font-bold ${lang === 'en' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>EN</button>
              <button type="button" onClick={() => setLang('ta')} className={`px-2 py-0.5 rounded font-bold ${lang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>தமிழ்</button>
            </div>
          </div>
          {events.map((ev: any, idx: number) => {
            let payload: Record<string, any> = {};
            try { payload = typeof ev.payloadJson === 'string' ? JSON.parse(ev.payloadJson) : (ev.payload || {}); } catch { payload = {}; }
            const f = generateBilingualEventCommentary({ sport: 'Athletics', eventType: ev.eventType, sequenceNo: ev.sequenceNo, actorName: ev.actorName, teamName: ev.teamName, payload, customCommentary: ev.commentary });
            return <div key={ev.id || idx} className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200">{lang === 'ta' ? f.commentaryTa : f.commentaryEn}</div>;
          })}
        </div>
      )}

      {showPoster && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-700 rounded-3xl max-w-lg w-full p-6 space-y-4 text-sm text-white relative">
            <button type="button" onClick={() => setShowPoster(false)} aria-label="Close poster" className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-300">
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="text-[10px] font-black tracking-widest uppercase text-amber-400">Sports Ghuru • Official Athletics Results</div>
              <h3 className="text-xl font-black">{match.team1Name}</h3>
              <div className="text-xs text-slate-400">{state.presetKey || 'WA_SENIOR'} • {state.discipline || 'TRACK'}</div>
            </div>
            <button type="button" onClick={() => window.print()} className="w-full min-h-[42px] rounded-xl bg-amber-500 text-slate-950 font-black inline-flex items-center justify-center gap-2">
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
