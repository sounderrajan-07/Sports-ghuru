import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Radio, Flame, ChevronRight, Activity } from 'lucide-react';

export const LiveScoreTicker: React.FC = () => {
  const [matches, setMatches] = useState<any[]>([]);
  const [breakingNews, setBreakingNews] = useState<any[]>([]);

  useEffect(() => {
    const fetchTickerData = async () => {
      try {
        const [scoresRes, newsRes] = await Promise.all([
          api.get('/scores/live'),
          api.get('/news/breaking'),
        ]);

        if (scoresRes.data.success) {
          setMatches(scoresRes.data.data || []);
        }
        if (newsRes.data.success) {
          setBreakingNews(newsRes.data.data || []);
        }
      } catch (err) {
        console.error('Ticker fetch error', err);
      }
    };

    fetchTickerData();
    const interval = setInterval(fetchTickerData, 20000); // 20s polling for live scores
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-slate-950 border-b border-slate-800 text-xs">
      {/* 1. Breaking News Ticker Line */}
      {breakingNews.length > 0 && (
        <div className="bg-red-950/80 border-b border-red-900/60 px-4 py-1.5 flex items-center justify-between text-white">
          <div className="flex items-center gap-3 overflow-hidden">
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

      {/* 2. Live Scores Horizontal Strip */}
      <div className="px-4 py-2 bg-slate-900 flex items-center gap-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0 pr-3 border-r border-slate-800">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-black text-[11px] uppercase tracking-wider text-emerald-400 flex items-center gap-1">
            <Radio className="w-3 h-3 text-emerald-400" />
            SCORES
          </span>
        </div>

        {matches.map((m) => (
          <Link
            key={m.id}
            to="/scores"
            className="flex items-center gap-2.5 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/80 shrink-0 text-slate-200 hover:border-blue-500/50 transition-all group"
          >
            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-slate-700 text-slate-300 rounded">
              {m.sport}
            </span>

            <div className="flex items-center gap-2 font-bold text-xs text-white">
              <span>{m.team1Name.split(' ')[0]} <span className="text-emerald-400 font-black">{m.team1Score}</span></span>
              <span className="text-slate-500 text-[10px]">vs</span>
              <span>{m.team2Name.split(' ')[0]} <span className="text-slate-300 font-semibold">{m.team2Score}</span></span>
            </div>

            <span className="text-[10px] text-blue-400 font-semibold max-w-[140px] truncate hidden md:inline">
              • {m.statusDetail}
            </span>
          </Link>
        ))}

        <Link
          to="/scores"
          className="text-xs font-bold text-blue-400 hover:text-blue-300 shrink-0 px-2 flex items-center gap-1 ml-auto"
        >
          Score Center <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};

