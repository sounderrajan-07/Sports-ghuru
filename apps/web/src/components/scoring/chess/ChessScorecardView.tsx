import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { generateBilingualEventCommentary } from '@sports-ghuru/shared';

interface ChessScorecardViewProps {
  match: any;
}

export const ChessScorecardView: React.FC<ChessScorecardViewProps> = ({ match }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showPoster, setShowPoster] = useState(false);

  const state = match?.state || {};
  const events: any[] = Array.isArray(match?.events) ? [...match.events].filter((e) => !e.isReverted).slice(-12).reverse() : [];

  return (
    <div className="space-y-5">
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase text-amber-400">
            {state.presetKey || 'FIDE_CLASSICAL_SWISS'} {state.isArmageddon ? '• Armageddon' : ''}
          </div>
          <h2 className="text-lg font-black text-white">
            ♔ {match.team1Name} vs ♚ {match.team2Name}
          </h2>
          <div className="text-xs text-emerald-400 font-bold">
            {state.result ? `${state.result} (${state.resultReason || ''})` : 'Game in progress'}
          </div>
        </div>
        <button type="button" onClick={() => setShowPoster(true)} className="min-h-[34px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black text-xs inline-flex items-center gap-1">
          <Printer className="w-3.5 h-3.5" /> Result Poster
        </button>
      </div>

      {state.pgn && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="font-black text-white uppercase">PGN Record</div>
          <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-cyan-300 font-mono text-[11px] whitespace-pre-wrap">{state.pgn}</pre>
        </div>
      )}

      {events.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white uppercase">Arbiter &amp; Game Log</h3>
            <div className="flex gap-1">
              <button type="button" onClick={() => setLang('en')} className={`px-2 py-0.5 rounded font-bold ${lang === 'en' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>EN</button>
              <button type="button" onClick={() => setLang('ta')} className={`px-2 py-0.5 rounded font-bold ${lang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>தமிழ்</button>
            </div>
          </div>
          {events.map((ev: any, idx: number) => {
            let payload: Record<string, any> = {};
            try { payload = typeof ev.payloadJson === 'string' ? JSON.parse(ev.payloadJson) : (ev.payload || {}); } catch { payload = {}; }
            const f = generateBilingualEventCommentary({ sport: 'Chess', eventType: ev.eventType, sequenceNo: ev.sequenceNo, actorName: ev.actorName, teamName: ev.teamName, payload, customCommentary: ev.commentary });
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
              <div className="text-[10px] font-black tracking-widest uppercase text-amber-400">Sports Ghuru • Official Chess Result</div>
              <h3 className="text-xl font-black">♔ {match.team1Name} vs ♚ {match.team2Name}</h3>
              <div className="text-2xl font-black text-emerald-400">{state.result || '—'}</div>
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
