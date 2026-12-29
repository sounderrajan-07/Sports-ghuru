import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, Sparkles, X, Zap } from 'lucide-react';
import {
  getChosenAvatarId,
  setChosenAvatarId,
  STAR_AVATAR_SPORT_COUNTS,
  STAR_AVATARS,
  type StarAvatarItem,
} from '../../lib/starAvatars.js';

type ReactionKind = 'idle' | 'wave' | 'celebrate' | 'powerup';

interface ChooseYourIconModalProps {
  open: boolean;
  onClose: () => void;
  onSelect?: (avatar: StarAvatarItem) => void;
}

const SPORTS_ORDER = [
  'All',
  'Cricket',
  'Kabaddi',
  'Football',
  'Badminton',
  'Volleyball',
  'Basketball',
  'Tennis',
  'Table Tennis',
  'Hockey',
  'Athletics',
  'Swimming',
  'Chess',
];

export const ChooseYourIconModal: React.FC<ChooseYourIconModalProps> = ({
  open,
  onClose,
  onSelect,
}) => {
  const [sport, setSport] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [chosenId, setChosenId] = useState<string | null>(() => getChosenAvatarId());
  const [preview, setPreview] = useState<StarAvatarItem | null>(null);
  const [reaction, setReaction] = useState<ReactionKind>('idle');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STAR_AVATARS.filter((a) => {
      if (sport !== 'All' && a.sport !== sport) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.sport.toLowerCase().includes(q) ||
        a.roleTeam.toLowerCase().includes(q)
      );
    });
  }, [sport, query]);

  if (!open || typeof document === 'undefined') return null;

  const handleConfirm = (avatar: StarAvatarItem) => {
    setChosenAvatarId(avatar.id);
    setChosenId(avatar.id);
    setReaction('celebrate');
    setSavedToast(`${avatar.name} set as your Icon`);
    onSelect?.(avatar);
    window.setTimeout(() => setSavedToast(null), 1800);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] bg-[#040c20]/95 backdrop-blur-md flex flex-col text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Your Icon"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-sky-200/20 bg-[#07122b]">
        <div>
          <h2
            className="text-xl font-bold uppercase tracking-wide text-[#ffd60a] leading-none"
            style={{ fontFamily: 'Oswald, sans-serif' }}
          >
            Choose Your Icon
          </h2>
          <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">
            {STAR_AVATARS.length} full-3D star avatars • lazy-loaded Web-ready portraits
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center"
          aria-label="Close icon library"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Search & Sport Filter Chips */}
      <div className="px-3 py-2.5 bg-[#0a1a3d] border-b border-sky-200/15 space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player, sport, or team (e.g. Messi, Dhoni)..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#060b19] border border-slate-700 text-sm text-white placeholder-slate-400"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SPORTS_ORDER.map((sp) => {
            const count = sp === 'All' ? STAR_AVATARS.length : STAR_AVATAR_SPORT_COUNTS[sp] || 0;
            const active = sport === sp;
            return (
              <button
                key={sp}
                type="button"
                onClick={() => setSport(sp)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition ${
                  active
                    ? 'bg-[#ffd60a] text-[#060b19] border-[#ffd60a]'
                    : 'bg-[#081634] text-slate-200 border-sky-200/20 hover:border-amber-300/50'
                }`}
              >
                {sp} <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {filtered.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <p className="text-sm font-bold text-slate-300">No icons match “{query}”.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSport('All');
              }}
              className="px-4 py-2 rounded-xl bg-[#10b981] text-[#052e22] text-xs font-extrabold"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
            {filtered.map((a) => {
              const isChosen = chosenId === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setPreview(a);
                    setReaction('idle');
                  }}
                  className={`relative rounded-2xl p-2 bg-[#081634]/95 border text-center flex flex-col items-center gap-1.5 transition active:scale-95 ${
                    isChosen
                      ? 'border-[#ffd60a] ring-2 ring-[#ffd60a]/40'
                      : 'border-sky-200/20 hover:border-emerald-400/60'
                  }`}
                >
                  <div
                    className="w-16 h-16 rounded-full overflow-hidden border-2 shadow-lg bg-[#060b19]"
                    style={{ borderColor: isChosen ? '#ffd60a' : a.primaryColor || '#10b981' }}
                  >
                    <img
                      src={a.url}
                      alt={a.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-[11px] font-extrabold text-white leading-tight line-clamp-2">
                    {a.name}
                  </span>
                  <span className="text-[9px] font-bold text-[#a9bce0]">{a.sport}</span>
                  {isChosen && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#ffd60a] text-[#060b19] grid place-items-center shadow">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                  {a.provisional && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500/90 text-[#060b19] text-[8px] font-black uppercase">
                      Prov
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Toast */}
      {savedToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[10070] px-4 py-2 rounded-full bg-[#10b981] text-[#052e22] text-xs font-extrabold shadow-xl">
          ✓ {savedToast}
        </div>
      )}

      {/* Big Animated Preview Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-[10060] bg-[#040c20]/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#07122b] border border-sky-200/30 p-5 text-center space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0a1a3d] text-[#34d399]">
                {preview.sport}
              </span>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="w-8 h-8 rounded-full bg-white/10 grid place-items-center"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center py-2">
              <div
                className={`w-36 h-36 rounded-full overflow-hidden border-4 shadow-2xl transition-transform duration-300 ${
                  reaction === 'celebrate'
                    ? 'scale-110 -translate-y-2 ring-4 ring-[#ffd60a]/60'
                    : reaction === 'powerup'
                      ? 'scale-105 ring-4 ring-[#22d3ee]/70'
                      : reaction === 'wave'
                        ? 'rotate-6 scale-105'
                        : ''
                }`}
                style={{ borderColor: preview.primaryColor || '#ffd60a' }}
              >
                <img src={preview.url} alt={preview.name} className="w-full h-full object-cover" />
              </div>
            </div>

            <div>
              <h3
                className="text-2xl font-bold uppercase text-white leading-tight"
                style={{ fontFamily: 'Oswald, sans-serif' }}
              >
                {preview.name}
              </h3>
              <p className="text-xs font-semibold text-[#a9bce0] mt-0.5">{preview.roleTeam}</p>
            </div>

            {preview.provisional && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-3 py-2 text-[10px] font-bold text-amber-200 text-left">
                ⚠ Provisional Icon: {preview.provisionalReason}
              </div>
            )}

            {/* Avatar Reactions */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setReaction('wave')}
                className="h-9 rounded-xl bg-[#0a1a3d] border border-sky-200/20 text-[11px] font-extrabold text-slate-100 hover:border-amber-300/60"
              >
                Wave
              </button>
              <button
                type="button"
                onClick={() => setReaction('celebrate')}
                className="h-9 rounded-xl bg-[#0a1a3d] border border-sky-200/20 text-[11px] font-extrabold text-amber-300 hover:border-amber-300/60 inline-flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Celebrate
              </button>
              <button
                type="button"
                onClick={() => setReaction('powerup')}
                className="h-9 rounded-xl bg-[#0a1a3d] border border-sky-200/20 text-[11px] font-extrabold text-cyan-300 hover:border-cyan-300/60 inline-flex items-center justify-center gap-1"
              >
                <Zap className="w-3.5 h-3.5" /> Power Up
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleConfirm(preview)}
              className="w-full h-11 rounded-2xl bg-[#ffd60a] text-[#060b19] font-extrabold text-sm shadow-lg active:scale-[0.98]"
            >
              {chosenId === preview.id ? '✓ Active Icon' : 'Use this avatar'}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

export default ChooseYourIconModal;
