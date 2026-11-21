import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Radio, Flame, ChevronRight, Activity } from 'lucide-react';

const FALLBACK_MATCHES = [
  {
    id: 'wpl-rcb-mi',
    sport: 'Cricket',
    tournamentName: 'WPL 2026',
    team1Name: 'RCB Women',
    team1Score: '174/4 (18.4)',
    team2Name: 'Mumbai Indians W',
    team2Score: '171/6 (20.0)',
    status: 'LIVE',
    statusDetail: 'RCBW need 3 runs from 8 balls - Perry 54*',
  },
  {
    id: 'csk-mi',
    sport: 'Cricket',
    tournamentName: 'IPL 2026',
    team1Name: 'Chennai Super Kings',
    team1Score: '195/6 (19.4)',
    team2Name: 'Mumbai Indians',
    team2Score: '192/8 (20.0)',
    status: 'LIVE',
    statusDetail: 'CSK need 4 runs from 2 balls',
  },
  {
    id: 'iwl-sethu',
    sport: 'Football',
    tournamentName: 'IWL 2026',
    team1Name: 'Sethu FC (TN)',
    team1Score: '2',
    team2Name: 'Gokulam Kerala',
    team2Score: '1',
    status: 'LIVE',
    statusDetail: '78th Min: Sethu FC pressing high',
  },
  {
    id: 'cfc-kb',
    sport: 'Football',
    tournamentName: 'ISL 2026',
    team1Name: 'Chennaiyin FC',
    team1Score: '2',
    team2Name: 'Kerala Blasters',
    team2Score: '1',
    status: 'LIVE',
    statusDetail: '89th Min: Corner to CFC',
  },
  {
    id: 'thalaivas',
    sport: 'Kabaddi',
    tournamentName: 'Pro Kabaddi Season 12',
    team1Name: 'Tamil Thalaivas',
    team1Score: '34',
    team2Name: 'Dabang Delhi',
    team2Score: '31',
    status: 'LIVE',
    statusDetail: '2nd Half - 36th Min: Super Tackle!',
  },
  {
    id: 'silambam-finals',
    sport: 'Silambam',
    tournamentName: 'State Girls Youth Cup',
    team1Name: 'Chennai Veera Girls',
    team1Score: '26 pts',
    team2Name: 'Madurai Wings',
    team2Score: '23 pts',
    status: 'LIVE',
    statusDetail: 'Round 3: Por-Silambam staff touch',
  },
  {
    id: 'prannoy',
    sport: 'Badminton',
    tournamentName: 'BWF India Open 2026',
    team1Name: 'H.S. Prannoy',
    team1Score: '19 (Game 3)',
    team2Name: 'Shi Yuqi',
    team2Score: '18 (Game 3)',
    status: 'LIVE',
    statusDetail: 'Deciding 3rd Game: 18-21, 21-19, 19-18',
  },
  {
    id: 'tnca-1st',
    sport: 'Cricket',
    tournamentName: 'TNCA 1st Division League',
    team1Name: 'Vijay CC',
    team1Score: '284/7',
    team2Name: 'Jolly Rovers',
    team2Score: '210/9',
    status: 'LIVE',
    statusDetail: 'Day 2 - 3rd Session: Vijay CC lead by 74 runs',
  },
];

export const LiveScoreTicker: React.FC = () => {
  const [matches, setMatches] = useState<any[]>(FALLBACK_MATCHES);
  const [breakingNews, setBreakingNews] = useState<any[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetchTickerData = async () => {
      try {
        const [scoresRes, newsRes] = await Promise.all([
          api.get('/scores/live'),
          api.get('/news/breaking'),
        ]);

        if (isMounted) {
          if (scoresRes.data.success && Array.isArray(scoresRes.data.data) && scoresRes.data.data.length > 0) {
            setMatches(scoresRes.data.data);
          }
          if (newsRes.data.success && Array.isArray(newsRes.data.data)) {
            setBreakingNews(newsRes.data.data);
          }
        }
      } catch (err) {
        console.warn('Ticker fetch fallback to local live state:', err);
      }
    };

    fetchTickerData();
    const interval = setInterval(fetchTickerData, 20000); // 20s polling for live scores
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Duplicate match cards twice to achieve an infinite seamless conveyor loop
  const displayMatches = matches.length > 0 ? matches : FALLBACK_MATCHES;
  const marqueeMatches = [...displayMatches, ...displayMatches];

  return (
    <div className="bg-slate-950 border-b border-slate-800 text-xs w-full overflow-hidden select-none">
      {/* 1. Breaking News Alert Strip */}
      {breakingNews.length > 0 && (
        <div className="bg-red-950/80 border-b border-red-900/60 px-4 py-1.5 flex items-center justify-between text-white overflow-hidden">
          <div className="flex items-center gap-3 overflow-hidden min-w-0">
            <span className="flex items-center gap-1.5 bg-red-600 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded tracking-wider shrink-0 animate-pulse">
              <Flame className="w-3 h-3 fill-white" />
              BREAKING NEWS
            </span>
            <div className="truncate font-semibold text-red-100 hover:text-white transition-colors">
              <Link to={`/news/${breakingNews[0].slug}`}>
                {breakingNews[0].title}
              </Link>
            </div>
          </div>
          <Link
            to="/news"
            className="hidden sm:flex items-center gap-1 text-[11px] font-bold text-red-300 hover:text-white shrink-0 ml-4"
          >
            All News <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* 2. Seamless Auto-Scrolling Live Scores Ribbon */}
      <div className="bg-slate-900 px-3 sm:px-4 py-2 flex items-center relative overflow-hidden group/ticker">
        {/* Left Sticky Badge with Gradient Edge Mask */}
        <div className="flex items-center gap-1.5 shrink-0 pr-3 z-20 bg-slate-900 shadow-[12px_0_15px_rgba(15,23,42,0.95)] border-r border-slate-800">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-black text-[11px] uppercase tracking-wider text-emerald-400 flex items-center gap-1">
            <Radio className="w-3 h-3 text-emerald-400" />
            SCORES
          </span>
        </div>

        {/* Center Conveyor Belt (Continuous Auto-Scroll, Pauses on Hover) */}
        <div className="overflow-hidden relative flex-1 min-w-0 mx-2 no-scrollbar scrollbar-none">
          <div
            className="whitespace-nowrap inline-flex items-center gap-3 animate-marquee group-hover/ticker:[animation-play-state:paused]"
            style={{
              animationDuration: `${Math.max(28, displayMatches.length * 7)}s`,
            }}
          >
            {marqueeMatches.map((m, idx) => (
              <Link
                key={`${m.id || 'match'}-${idx}`}
                to="/scores"
                className="inline-flex items-center gap-2 bg-slate-800/90 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/80 shrink-0 text-slate-200 hover:border-emerald-500/60 transition-all hover:scale-[1.02] shadow-xs"
                title={`${m.team1Name} vs ${m.team2Name} - Click to open Match Center`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase px-1.5 py-0.5 bg-slate-700 text-slate-300 rounded">
                    {m.sport}
                  </span>
                  {(m.tournamentName?.toLowerCase().includes('women') ||
                    m.tournamentName?.toLowerCase().includes('wpl') ||
                    m.tournamentName?.toLowerCase().includes('iwl') ||
                    m.tournamentName?.toLowerCase().includes('girl') ||
                    m.team1Name?.toLowerCase().includes('women') ||
                    m.team1Name?.toLowerCase().includes('girls')) && (
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-pink-500/20 text-pink-300 border border-pink-500/40 rounded">
                      👧 WOMEN'S
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 font-bold text-xs text-white">
                  <span>
                    {m.team1Name.split(' ')[0]}{' '}
                    <span className="text-emerald-400 font-black">{m.team1Score || '-'}</span>
                  </span>
                  <span className="text-slate-500 text-[10px]">vs</span>
                  <span>
                    {m.team2Name.split(' ')[0]}{' '}
                    <span className="text-slate-300 font-semibold">{m.team2Score || '-'}</span>
                  </span>
                </div>

                <span className="text-[10px] text-blue-400 font-semibold max-w-[170px] truncate">
                  • {m.statusDetail}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Right Sticky Score Center Shortcut */}
        <div className="shrink-0 pl-3 z-20 bg-slate-900 shadow-[-12px_0_15px_rgba(15,23,42,0.95)] border-l border-slate-800 hidden sm:flex">
          <Link
            to="/scores"
            className="text-xs font-bold text-blue-400 hover:text-blue-300 px-1.5 py-0.5 flex items-center gap-0.5 hover:underline whitespace-nowrap"
          >
            Score Center <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
