import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Play, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ANIMATION_REGISTRY,
  getRegistryCounts,
} from '../../animations/registry.js';
import type { AnimationCategory, AnimationEntry } from '../../animations/types.js';
import { CelebrationStage } from '../../components/animation/CelebrationStage.js';
import type { CelebrationEventPayload, CelebrationEventType } from '../../lib/celebrationEngine.js';

const CATEGORY_LABELS: Array<{ key: 'all' | AnimationCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'core.cricket', label: 'core.cricket' },
  { key: 'sport.moment', label: 'sport.moment' },
  { key: 'after.match', label: 'after.match' },
  { key: 'signature', label: 'signature' },
  { key: 'clock', label: 'clock' },
  { key: 'attention', label: 'attention' },
  { key: 'profile.avatar', label: 'profile.avatar' },
];

const STATUS_STYLE: Record<AnimationEntry['status'], string> = {
  verified: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  wired: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  built: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  planned: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

function samplePayloadFor(entry: AnimationEntry): CelebrationEventPayload {
  const mapById: Record<string, CelebrationEventType> = {
    'core.cricket.six': 'SIX',
    'core.cricket.four': 'FOUR',
    'core.cricket.wicket': 'WICKET',
    'core.cricket.fifty': 'FIFTY',
    'sport.moment.kabaddi.super-raid': 'SUPER_RAID',
    'sport.moment.kabaddi.super-tackle': 'SUPER_TACKLE',
    'sport.moment.kabaddi.all-out': 'ALL_OUT',
    'sport.moment.football.goal': 'GOAL',
    'sport.moment.football.hat-trick': 'HAT_TRICK',
    'sport.moment.football.saved': 'SAVED',
    'sport.moment.badminton.smash': 'SMASH',
    'sport.moment.badminton.match-point': 'MATCH_POINT',
    'sport.moment.badminton.comeback': 'COMEBACK',
    'sport.moment.volleyball.super-spike': 'SUPER_SPIKE',
    'sport.moment.volleyball.ace': 'ACE',
    'sport.moment.volleyball.block': 'BLOCK',
    'sport.moment.basketball.slam-dunk': 'SLAM_DUNK',
    'sport.moment.basketball.three-pointer': 'THREE_POINTER',
    'sport.moment.basketball.buzzer-beater': 'BUZZER_BEATER',
    'sport.moment.tennis.ace': 'TENNIS_ACE',
    'sport.moment.tennis.break': 'BREAK_POINT',
    'sport.moment.tennis.match-point': 'TENNIS_MATCH_POINT',
    'sport.moment.tabletennis.smash': 'TT_SMASH',
    'sport.moment.tabletennis.deuce': 'DEUCE',
    'sport.moment.tabletennis.match-point': 'TT_MATCH_POINT',
    'sport.moment.hockey.goal': 'HOCKEY_GOAL',
    'sport.moment.hockey.hat-trick': 'HOCKEY_HAT_TRICK',
    'sport.moment.hockey.saved': 'HOCKEY_SAVED',
    'sport.moment.athletics.gold': 'GOLD',
    'sport.moment.athletics.new-record': 'NEW_RECORD',
    'sport.moment.athletics.photo-finish': 'PHOTO_FINISH',
    'sport.moment.swimming.gold': 'SWIM_GOLD',
    'sport.moment.swimming.new-record': 'SWIM_RECORD',
    'sport.moment.swimming.final-touch': 'FINAL_TOUCH',
    'sport.moment.chess.checkmate': 'CHECKMATE',
    'sport.moment.chess.check': 'CHECK',
    'sport.moment.chess.brilliant-move': 'BRILLIANT_MOVE',
    'after.match.match-win': 'MATCH_WIN',
    'after.match.mvp-reveal': 'MVP_ANNOUNCED',
  };

  return {
    eventId: `gal-${entry.id}-${Date.now()}`,
    matchId: 'gallery-preview',
    sport: entry.sport === 'All' ? 'Cricket' : entry.sport,
    eventType: mapById[entry.id] || 'SIX',
    playerName: entry.nameEN,
    teamName: 'Sports Ghuru XI',
    teamShort: 'SG',
    teamColor: entry.colours[0] || '#ffd60a',
    playerScore: `${entry.nameTA} • ${entry.durationMs}ms`,
    teamScoreBefore: 53,
    teamScoreAfter: 59,
    wicketsAfter: 1,
    timestamp: new Date().toISOString(),
  };
}

export const AnimationsGalleryPage: React.FC = () => {
  const counts = useMemo(() => getRegistryCounts(), []);
  const [cat, setCat] = useState<'all' | AnimationCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AnimationEntry['status']>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [playingEvent, setPlayingEvent] = useState<CelebrationEventPayload | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANIMATION_REGISTRY.filter((e) => {
      if (cat !== 'all' && e.category !== cat) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.id.toLowerCase().includes(q) ||
        e.nameEN.toLowerCase().includes(q) ||
        e.nameTA.toLowerCase().includes(q) ||
        e.sport.toLowerCase().includes(q) ||
        e.heroObject.toLowerCase().includes(q)
      );
    });
  }, [cat, statusFilter, query]);

  return (
    <div className="min-h-screen bg-[#060b19] text-slate-100 pb-24">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {/* Header */}
        <div className="rounded-3xl bg-[#0b152b] border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-extrabold uppercase tracking-wider mb-2">
              <Sparkles className="w-3 h-3" /> Rescue Registry Control Tool
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {counts.total} registry entries
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Expected: <strong className="text-white">{counts.expectedTotal}</strong> · Verified:{' '}
              <strong className="text-emerald-300">{counts.byStatus.verified}</strong> · Wired:{' '}
              <strong className="text-cyan-300">{counts.byStatus.wired}</strong> · Built (preview-only):{' '}
              <strong className="text-amber-300">{counts.byStatus.built}</strong> · Planned:{' '}
              <strong className="text-slate-300">{counts.byStatus.planned}</strong>
            </p>
          </div>
          <Link
            to="/demo/celebration"
            className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs uppercase text-center"
          >
            Open Prototype Hubs
          </Link>
        </div>

        {/* Category Counts */}
        <div className="flex flex-wrap gap-2">
          {CATEGORY_LABELS.map((c) => {
            const count = c.key === 'all' ? counts.total : counts.byCategory[c.key];
            const active = cat === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setCat(c.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-[#0f172a] text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                {c.label} <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Search + Status filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search id, name (EN/TA), sport, or hero object..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0f172a] border border-slate-700 text-sm text-white placeholder-slate-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-10 px-3 rounded-xl bg-[#0f172a] border border-slate-700 text-xs font-bold text-white"
          >
            <option value="all">All Statuses</option>
            <option value="verified">verified ({counts.byStatus.verified})</option>
            <option value="wired">wired ({counts.byStatus.wired})</option>
            <option value="built">built ({counts.byStatus.built})</option>
            <option value="planned">planned ({counts.byStatus.planned})</option>
          </select>
        </div>

        {/* Registry Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((entry) => {
            const open = expandedId === entry.id;
            return (
              <div
                key={entry.id}
                className="rounded-2xl bg-[#0f172a] border border-slate-800 p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-slate-400 truncate">{entry.id}</div>
                    <h3 className="text-sm font-black text-white leading-tight">{entry.nameEN}</h3>
                    <div className="text-xs font-bold text-amber-300">{entry.nameTA}</div>
                  </div>
                  <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${STATUS_STYLE[entry.status]}`}>
                    {entry.status === 'planned' ? 'NOT BUILT' : entry.status}
                  </span>
                </div>

                <div className="text-[11px] text-slate-300 line-clamp-2">
                  <strong className="text-slate-400">Hero:</strong> {entry.heroObject}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
                  <span className="text-[10px] font-bold text-slate-400">
                    {entry.sport} · {entry.durationMs}ms · {entry.priority}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : entry.id)}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
                      aria-label="Inspect registry entry"
                    >
                      {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayingEvent(samplePayloadFor(entry))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black"
                    >
                      <Play className="w-3 h-3 fill-slate-950" /> Play
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-1 pt-2 border-t border-slate-800 text-[10.5px] text-slate-300 space-y-1 font-mono">
                    <div>trigger: <span className="text-cyan-300">{entry.triggerEvent}</span></div>
                    <div>queue: <span className="text-amber-300">{entry.queuePolicy}</span> · sound: {entry.sound}</div>
                    <div>beats: {entry.beats.map((b) => `${b.name}(${b.startMs}-${b.endMs}ms)`).join(' → ')}</div>
                    <div>proof: {entry.acceptanceProof} · poster: {String(entry.sharePoster)}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {playingEvent && (
        <CelebrationStage
          event={playingEvent}
          variant="public"
          onComplete={() => setPlayingEvent(null)}
        />
      )}
    </div>
  );
};

export default AnimationsGalleryPage;
