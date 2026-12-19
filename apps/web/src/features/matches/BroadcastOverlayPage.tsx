import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy } from 'lucide-react';

/**
 * Broadcast overlay (Phase 3 stream graphics).
 * A chromeless scorebug designed as an OBS/browser-source overlay:
 * open /matches/:id/broadcast?transparent=1 in OBS to layer it over video.
 * Data refreshes from the match API (SSE is unnecessary for a graphic —
 * polling every 10s keeps it current without holding a stream).
 */
export const BroadcastOverlayPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const transparent = searchParams.get('transparent') === '1';
  const [match, setMatch] = useState<any | null>(null);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get(`/matches/${id}`);
        if (!cancelled && res.data?.success) {
          setMatch(res.data.data);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    load();
    timerRef.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 10_000);
    return () => {
      cancelled = true;
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [id]);

  if (!match) {
    return (
      <div className={transparent ? 'min-h-screen bg-transparent' : 'min-h-screen bg-black flex items-center justify-center'}>
        {failed ? (
          <p className="text-white/80 text-sm font-bold bg-black/60 px-4 py-2 rounded-full">Match not found</p>
        ) : (
          <div className="w-10 h-10 rounded-full border-b-2 border-lime-400 animate-spin" />
        )}
      </div>
    );
  }

  const statusUpper = String(match.status || '').toUpperCase();
  const isLive = statusUpper === 'LIVE' || statusUpper === 'PAUSED';
  const winner = match.winnerName || null;

  const teamBlock = (name: string, score: string, isWinner: boolean, alignRight = false) => (
    <div className={`flex flex-col gap-1 min-w-0 ${alignRight ? 'items-end text-right' : 'items-start'}`}>
      <div
        className="font-extrabold text-lg sm:text-2xl leading-tight line-clamp-2 break-words"
        style={{ color: isWinner ? '#A3E635' : '#FFFFFF' }}
        title={name}
      >
        {name}
      </div>
      <div
        className="text-3xl sm:text-5xl font-black tabular-nums leading-none shrink-0"
        style={{ color: isWinner ? '#A3E635' : '#FFFFFF' }}
      >
        {score}
      </div>
    </div>
  );

  return (
    <div className={transparent ? 'min-h-screen bg-transparent' : 'min-h-screen bg-black'}>
      <div className="min-h-screen flex flex-col items-center justify-end p-4 sm:p-8 gap-3">
        {/* Live bug */}
        {isLive && (
          <div className="self-start inline-flex items-center gap-2 bg-black/70 backdrop-blur px-3 py-1.5 rounded-full border border-white/20">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
            <span className="text-white text-xs font-black tracking-widest">LIVE · SPORTS GHURU</span>
          </div>
        )}

        {/* Scorebug */}
        <div className="w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl border border-white/15" style={{ background: 'linear-gradient(180deg, rgba(6,40,28,0.94), rgba(3,24,17,0.96))' }}>
          <div className="px-4 sm:px-6 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-lime-300">
              {match.sport} · {match.format}
              {match.competitionCategory ? ` · ${match.competitionCategory}` : ''}
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-white/60 truncate max-w-[60%]">{match.title}</span>
          </div>

          <div className="px-4 sm:px-6 py-3 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="flex justify-start min-w-0">{teamBlock(match.team1Name, match.team1ScoreDisplay || '0', winner === match.team1Name)}</div>
            <div className="hidden sm:block text-white/40 font-black text-sm">VS</div>
            <div className="flex justify-start sm:justify-end min-w-0">{teamBlock(match.team2Name, match.team2ScoreDisplay || '0', winner === match.team2Name, true)}</div>
          </div>

          {(match.resultSummary || match.winnerName || match.statusDetail) && (
            <div className="px-4 sm:px-6 pb-3 flex flex-wrap items-center gap-2">
              {winner && <Trophy className="w-4 h-4 text-lime-400 shrink-0" aria-hidden="true" />}
              <span className="text-sm sm:text-base font-bold text-white">
                {match.resultSummary || (winner ? `${winner} won` : match.statusDetail)}
              </span>
            </div>
          )}

          <div className="px-4 sm:px-6 py-2 bg-black/35 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-white/60">
            <span className="truncate">{match.venue}, {match.city}</span>
            <span className="font-black tracking-widest uppercase">{statusUpper === 'VERIFIED' ? 'Verified Result' : statusUpper}</span>
          </div>
        </div>

        {!transparent && (
          <p className="text-white/50 text-xs text-center print:hidden">
            Broadcast overlay — add <span className="font-mono font-bold text-white/80">?transparent=1</span> to use as an OBS browser source over your stream.
          </p>
        )}
      </div>
    </div>
  );
};
