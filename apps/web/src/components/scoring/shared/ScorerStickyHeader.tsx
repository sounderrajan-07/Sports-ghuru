import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  Coins,
  Maximize2,
  Minimize2,
  MoreVertical,
  Pause,
  Play,
  RotateCcw,
  Sun,
  SunDim,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { MatchStatus } from '../../ui/MatchStatus.js';

interface ScorerStickyHeaderProps {
  match: any;
  busy: boolean;
  isOnline: boolean;
  offlineCount: number;
  isFinalized: boolean;
  isFullscreen: boolean;
  sunlight: boolean;
  onToggleSunlight: () => void;
  onToggleFullscreen: () => void;
  onSyncOffline: () => void;
  onUndo: () => void;
  onOpenToss: () => void;
  onOpenLineups: () => void;
  onUpdateStatus: (
    nextStatus: 'LIVE' | 'PAUSED' | 'COMPLETED' | 'RESULT_PENDING_APPROVAL' | 'ABANDONED'
  ) => void;
  onRequestConfirm: (action: 'COMPLETED' | 'RESULT_PENDING_APPROVAL' | 'ABANDONED') => void;
}

export const ScorerStickyHeader: React.FC<ScorerStickyHeaderProps> = ({
  match,
  busy,
  isOnline,
  offlineCount,
  isFinalized,
  isFullscreen,
  sunlight,
  onToggleSunlight,
  onToggleFullscreen,
  onSyncOffline,
  onUndo,
  onOpenToss,
  onOpenLineups,
  onUpdateStatus,
  onRequestConfirm,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const tossRecorded = Boolean(match.tossWinner || match.rulesConfig?.tossWinner);
  const liveBlockedReason = !match.lineupConfirmed
    ? 'Confirm complete playing lineups for both teams first'
    : match.sport === 'Cricket' && !tossRecorded
      ? 'Record the toss before going live'
      : null;

  return (
    <header className="sticky top-0 z-40 bg-brand-midnight/95 backdrop-blur-lg border-b border-slate-800 shadow-lg">
      <div className="max-w-5xl mx-auto px-4 py-2.5 space-y-2">
        {/* Top Row: Back + Match Title + Quiet Sync Line + Header Menu (Sunlight inside Menu) */}
        <div className="flex items-center justify-between gap-2 relative">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to={`/matches/${match.id}`}
              aria-label="Back to scorecard"
              className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-300 hover:text-white shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-extrabold text-white truncate">
                  {match.title}
                </span>
                <MatchStatus status={match.status} isVerified={Boolean(match.isVerified)} />
              </div>

              {/* Quiet Single-Line Offline / Sync Status */}
              <div className="text-[12px] text-slate-400 flex items-center gap-2 truncate">
                <span>
                  {match.sport} ·{' '}
                  {!isOnline
                    ? `Offline (${offlineCount} queued)`
                    : busy
                      ? 'Saving...'
                      : `Synced v${match.stateVersion || 1}`}
                </span>
                {isOnline && offlineCount > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onSyncOffline}
                    className="font-bold text-amber-400 underline"
                  >
                    Sync {offlineCount}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={onUndo}
              aria-label="Undo last scoring event"
              className="min-h-[44px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[13px] font-extrabold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Scorer options menu"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-brand-card border border-slate-700 text-slate-200 hover:text-white"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>

          {/* Overflow Menu: Sunlight Toggle + Fullscreen + Match Controls */}
          {menuOpen && (
            <div
              className="absolute right-0 top-12 w-64 rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl p-2 space-y-1 z-50"
              role="menu"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleSunlight();
                  setMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-white hover:bg-slate-800 flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  {sunlight ? (
                    <SunDim className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Sun className="w-4 h-4 text-amber-400" />
                  )}
                  Sunlight Mode
                </span>
                <span className="text-[12px] text-emerald-400 font-extrabold">
                  {sunlight ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleFullscreen();
                  setMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-white hover:bg-slate-800 flex items-center gap-2"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-cyan-400" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-cyan-400" />
                )}
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}</span>
              </button>

              {!isFinalized && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenLineups();
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-white hover:bg-slate-800 flex items-center gap-2"
                  >
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                    <span>Playing Lineups</span>
                  </button>

                  {match.status === 'LIVE' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onUpdateStatus('PAUSED');
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-white hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Pause className="w-4 h-4 text-slate-300" />
                      <span>Pause Match</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-slate-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestConfirm('COMPLETED');
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-blue-300 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Complete Match</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestConfirm('RESULT_PENDING_APPROVAL');
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-emerald-300 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Submit for Verification</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestConfirm('ABANDONED');
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-rose-400 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Abandon Match</span>
                  </button>
                </>
              )}

              {match.status === 'COMPLETED' && !match.isVerified && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestConfirm('RESULT_PENDING_APPROVAL');
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left text-[14px] font-bold text-emerald-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Submit for Verification</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sticky Arm's-Length Score Strip + Pre-Live Quick Start */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-[15px]">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-semibold text-slate-300 truncate max-w-[100px] sm:max-w-[170px]">
                {match.team1Name}
              </span>
              <strong className="text-[22px] sm:text-[26px] font-black text-emerald-400 tabular-nums leading-none">
                {match.team1ScoreDisplay || '0'}
              </strong>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-semibold text-slate-300 truncate max-w-[100px] sm:max-w-[170px]">
                {match.team2Name}
              </span>
              <strong className="text-[22px] sm:text-[26px] font-black text-amber-300 tabular-nums leading-none">
                {match.team2ScoreDisplay || '0'}
              </strong>
            </div>
          </div>

          {!isFinalized && match.status !== 'LIVE' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onOpenToss}
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[13px] font-bold inline-flex items-center gap-1"
              >
                <Coins className="w-3.5 h-3.5" /> Toss
              </button>
              <button
                type="button"
                disabled={busy || Boolean(liveBlockedReason)}
                title={liveBlockedReason || 'Go Live'}
                onClick={() => onUpdateStatus('LIVE')}
                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500 text-slate-950 text-[13px] font-black inline-flex items-center gap-1 disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" /> Go Live
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
