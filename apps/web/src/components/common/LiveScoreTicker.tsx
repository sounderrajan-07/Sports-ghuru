import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { ChevronRight } from 'lucide-react';

/**
 * Scores ticker (SG-UI-05/06): ONE dark-green strip (#064E3B) above the
 * header. Breaking news is merged in as a ticker item (only when a real
 * breaking story exists). Live scores are lime; LIVE is a red dot + text,
 * never colour alone. Pauses on hover/focus; prefers-reduced-motion stops
 * the marquee via tokens.css. Matches are deduped by id (SG-UI-04).
 */
export const LiveScoreTicker: React.FC = () => {
  const scoresQuery = useQuery({
    queryKey: ['scores-live'],
    queryFn: async () => {
      const res = await api.get('/scores/live');
      return res.data.success && Array.isArray(res.data.data) ? res.data.data : [];
    },
    refetchInterval: 20_000,
  });
  const breakingQuery = useQuery({
    queryKey: ['news-breaking'],
    queryFn: async () => {
      const res = await api.get('/news/breaking');
      return res.data.success && Array.isArray(res.data.data) ? res.data.data : [];
    },
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  const curationQuery = useQuery({
    queryKey: ['public-curation'],
    queryFn: async () => {
      const res = await api.get('/curation');
      return res.data?.success ? res.data.data : null;
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const tickerCfg = curationQuery.data?.ticker;
  const maxItems = tickerCfg?.maxItems ?? 12;

  const displayMatches = useMemo(() => {
    const seen = new Set<string>();
    const out: any[] = [];
    for (const m of scoresQuery.data ?? []) {
      const key = String(m.id || `${m.sport}|${m.team1Name}|${m.team2Name}`);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(m);
      if (out.length >= maxItems) break;
    }
    return out;
  }, [scoresQuery.data, maxItems]);

  if (tickerCfg && tickerCfg.enabled === false) {
    return null;
  }

  const loadingTicker = scoresQuery.isPending;
  const breakingNews: any[] = breakingQuery.data ?? [];
  const breaking = breakingNews[0] || null;

  const marqueeMatches = displayMatches.length > 0 ? [...displayMatches, ...displayMatches] : [];

  return (
    <div className="sg-on-dark text-white text-xs w-full overflow-hidden select-none" aria-label="Live scores ticker">
      <div className="ticker-ribbon px-3 sm:px-4 py-2 flex items-center relative overflow-hidden group/ticker">
        {/* Left label: red LIVE dot + text */}
        <div className="relative shrink-0 z-20 flex items-center">
          <span className="ticker-live-badge inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider" aria-label="Live scores">
            <span className="sg-live-dot animate-pulse" aria-hidden="true" />
            Scores
          </span>
          <span className="ticker-edge-left pointer-events-none absolute top-0 bottom-0 -right-8 w-8" aria-hidden="true" />
        </div>

        <div className="overflow-hidden relative flex-1 min-w-0 mx-2 no-scrollbar scrollbar-none">
          {displayMatches.length === 0 && !breaking ? (
            <div className="text-xs text-white/70 font-medium py-1" aria-live="off">
              {loadingTicker
                ? 'Syncing live match ticker...'
                : 'No live matches underway right now — browse fixtures in Score Center.'}
            </div>
          ) : (
            <div
              className="whitespace-nowrap inline-flex items-center gap-3 animate-marquee group-hover/ticker:[animation-play-state:paused] group-focus-within/ticker:[animation-play-state:paused] active:[animation-play-state:paused]"
              style={{
                animationDuration: `${Math.max(28, (displayMatches.length + (breaking ? 1 : 0)) * 7)}s`,
              }}
            >
              {breaking && (
                <Link
                  key={`breaking-${breaking.id || breaking.slug}`}
                  to={`/news/${breaking.slug}`}
                  className="ticker-chip inline-flex items-center gap-2 px-3 py-1.5 rounded-lg shrink-0 transition-all hover:scale-[1.02]"
                  title={breaking.title}
                >
                  <span className="sg-live-dot" aria-hidden="true" />
                  <span className="font-black uppercase tracking-wide text-[#FCA5A5]">Breaking</span>
                  <span className="font-semibold max-w-[320px] truncate">{breaking.title}</span>
                </Link>
              )}
              {marqueeMatches.map((m, idx) => {
                const statusUpper = String(m.status || '').toUpperCase();
                const isLive = statusUpper === 'LIVE' || statusUpper.includes('IN_PROGRESS') || statusUpper === 'ONGOING' || statusUpper === 'PAUSED';
                const isWomens =
                  m.tournamentName?.toLowerCase().includes('women') ||
                  m.tournamentName?.toLowerCase().includes('wpl') ||
                  m.tournamentName?.toLowerCase().includes('iwl') ||
                  m.tournamentName?.toLowerCase().includes('girl') ||
                  m.team1Name?.toLowerCase().includes('women') ||
                  m.team1Name?.toLowerCase().includes('girls');
                return (
                  <Link
                    key={`${m.id || 'match'}-${idx}`}
                    to={m.isScoringMatch ? `/matches/${m.id}` : '/scores'}
                    className="ticker-chip inline-flex items-center gap-2 px-3 py-1.5 rounded-lg shrink-0 transition-all hover:scale-[1.02]"
                    title={`${m.team1Name} vs ${m.team2Name} - Click to open Match Center`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="ticker-sport-badge text-xs font-black uppercase px-1.5 py-0.5 rounded">
                        {m.sport}
                      </span>
                      {isLive && (
                        <span className="inline-flex items-center gap-1 font-black text-[11px] text-[#FCA5A5]">
                          <span className="sg-live-dot" aria-hidden="true" />
                          LIVE
                        </span>
                      )}
                      {isWomens && (
                        <span className="text-xs font-black uppercase px-1.5 py-0.5 rounded bg-pink-400/20 text-pink-200 border border-pink-300/40">
                          Women&apos;s
                        </span>
                      )}
                    </span>

                    <span className="flex items-center gap-1.5 font-bold text-xs text-white tabular-nums">
                      <span>
                        {m.team1Name.split(' ')[0]}{' '}
                        <span className={isLive ? 'ticker-score-live font-black' : 'font-semibold text-white/85'}>
                          {m.team1Score || '-'}
                        </span>
                      </span>
                      <span className="text-white/50 text-xs">vs</span>
                      <span>
                        {m.team2Name.split(' ')[0]}{' '}
                        <span className={isLive ? 'ticker-score-live-2 font-black' : 'font-semibold text-white/85'}>
                          {m.team2Score || '-'}
                        </span>
                      </span>
                    </span>

                    <span className="text-xs text-white/65 font-semibold max-w-[170px] truncate">
                      • {m.statusDetail}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative shrink-0 z-20 hidden lg:flex items-center pl-1">
          <span className="ticker-edge-right pointer-events-none absolute top-0 bottom-0 -left-8 w-8" aria-hidden="true" />
          <Link
            to="/scores"
            className="ticker-shortcut text-xs font-bold text-white px-2.5 py-1 rounded-full flex items-center gap-0.5 whitespace-nowrap transition-colors"
          >
            Score Center <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
