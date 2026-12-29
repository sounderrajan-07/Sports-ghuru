import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Heart, Sparkles, X } from 'lucide-react';
import { LIVING_ATHLETES, type LivingAthleteProfile } from '../../lib/proto3Data.js';
import { findStarAvatar, getChosenAvatarId, type StarAvatarItem } from '../../lib/starAvatars.js';
import { ChooseYourIconModal } from './ChooseYourIconModal.js';

function loadImageSafe(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const t = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(t);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(t);
      resolve(null);
    };
    img.src = src;
  });
}

async function downloadProfilePng(a: LivingAthleteProfile, iconUrl?: string | null) {
  const avatarImg = await loadImageSafe(iconUrl);
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 1350);
  grad.addColorStop(0, '#0c2150');
  grad.addColorStop(0.55, '#07122b');
  grad.addColorStop(1, '#040c20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow = ctx.createRadialGradient(540, 380, 30, 540, 380, 480);
  glow.addColorStop(0, `${a.accent}66`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 900);

  ctx.strokeStyle = a.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, 1008, 1278);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 32px Manrope, sans-serif';
  ctx.fillText('SPORTS GHURU • ATHLETE PASSPORT', 540, 120);

  const cx = 540;
  const cy = 380;
  const r = 135;
  if (avatarImg && avatarImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const scale = Math.max((r * 2) / avatarImg.naturalWidth, (r * 2) / avatarImg.naturalHeight);
    const dw = avatarImg.naturalWidth * scale;
    const dh = avatarImg.naturalHeight * scale;
    ctx.drawImage(avatarImg, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(cx - 56, cy + r - 20, 112, 34);
    ctx.fillStyle = '#060b19';
    ctx.font = '800 20px Manrope, sans-serif';
    ctx.fillText('3D ICON', cx, cy + r + 4);
  } else {
    // Visibly marked fallback crest (never pretends to be a 3D icon)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = a.accent;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 96px Oswald, sans-serif';
    ctx.fillText(a.short || a.name.slice(0, 2).toUpperCase(), cx, cy + 32);
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - 66, cy + r - 20, 132, 34);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px Manrope, sans-serif';
    ctx.fillText('NO ICON', cx, cy + r + 4);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 84px Oswald, sans-serif';
  ctx.fillText(a.name.toUpperCase(), 540, 620);

  ctx.fillStyle = '#a9bce0';
  ctx.font = '700 34px Manrope, sans-serif';
  ctx.fillText(`${a.sport} • ${a.role} • ${a.team}`, 540, 680);

  ctx.fillStyle = '#ffd60a';
  ctx.font = '700 30px Manrope, sans-serif';
  ctx.fillText(a.tagline, 540, 745);

  const stats = a.stats.slice(0, 4);
  stats.forEach((st, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 110 + col * 440;
    const y = 820 + row * 170;
    ctx.fillStyle = 'rgba(8,22,52,0.92)';
    ctx.fillRect(x, y, 420, 140);
    ctx.strokeStyle = 'rgba(140,190,255,0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, 420, 140);
    ctx.fillStyle = a.accent;
    ctx.font = '700 56px Oswald, sans-serif';
    ctx.fillText(String(st.value), x + 210, y + 76);
    ctx.fillStyle = '#a9bce0';
    ctx.font = '800 24px Manrope, sans-serif';
    ctx.fillText(String(st.label).toUpperCase(), x + 210, y + 114);
  });

  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 28px Manrope, sans-serif';
  ctx.fillText('VERIFIED BY SPORTS GHURU', 540, 1255);

  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sg-athlete-${a.id}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}

export const AthleteProfileVisitHub: React.FC = () => {
  const [selected, setSelected] = useState<LivingAthleteProfile | null>(null);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [chosenIconId, setChosenIconId] = useState<string | null>(() => getChosenAvatarId());
  const [reaction, setReaction] = useState<'idle' | 'wave' | 'celebrate' | 'powerup'>('idle');

  const resolveAvatarFor = (a: LivingAthleteProfile): StarAvatarItem | null =>
    findStarAvatar(chosenIconId) || findStarAvatar(a.name) || null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold uppercase text-xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
            Living Athlete Visits
          </h2>
          <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">
            102 real 3D icons • Reactions • Passport PNG
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIconPickerOpen(true)}
          className="shrink-0 px-3 py-2 rounded-xl bg-[#ffd60a] text-[#060b19] text-[11px] font-black uppercase inline-flex items-center gap-1 shadow"
        >
          <Sparkles className="w-3.5 h-3.5" /> Icons (102)
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {LIVING_ATHLETES.map((a) => {
          const av = resolveAvatarFor(a);
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setSelected(a);
                setReaction('idle');
              }}
              className="rounded-2xl bg-[#081634]/90 border border-sky-200/30 p-3 text-left flex flex-col gap-2 hover:border-amber-300/60 active:scale-[0.97] transition"
            >
              {av ? (
                <img
                  src={av.url}
                  alt={a.name}
                  loading="lazy"
                  className="w-12 h-12 rounded-full object-cover border-2 border-amber-300 shadow-lg bg-[#060b19]"
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-full grid place-items-center font-black text-lg text-white border border-slate-500 bg-slate-800 shadow-lg"
                  style={{ fontFamily: 'var(--sgp-display)' }}
                >
                  {a.short || a.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="font-bold uppercase text-base text-white leading-tight" style={{ fontFamily: 'var(--sgp-display)' }}>{a.name}</div>
                <div className="text-[10.5px] font-bold text-[#a9bce0] mt-0.5">{a.sport} • {a.team}</div>
              </div>
            </button>
          );
        })}
      </div>

      {selected && typeof document !== 'undefined' && createPortal(
        (() => {
          const av = resolveAvatarFor(selected);
          return (
            <div
              role="dialog"
              aria-modal="true"
              className="sg-proto-takeover"
              style={{ '--accent': selected.accent, '--accent-2': selected.accent2 } as React.CSSProperties}
              onKeyDown={(e) => { if (e.key === 'Escape') setSelected(null); }}
            >
              <div className="sg-proto-rays" style={{ opacity: 0.6 }} aria-hidden="true" />
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelected(null)}
                className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-[#081634]/90 border border-sky-200/40 text-white grid place-items-center"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 h-full overflow-y-auto flex flex-col items-center justify-center px-5 py-12 text-center max-w-md mx-auto gap-3.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-black uppercase">
                  Athlete Profile Preview
                </span>

                <div className={`relative transition-transform duration-300 ${
                  reaction === 'celebrate' ? 'scale-110 -translate-y-2' : reaction === 'wave' ? 'rotate-6 scale-105' : reaction === 'powerup' ? 'scale-105' : ''
                }`}>
                  <span className="absolute -inset-3 rounded-full blur-xl opacity-60" style={{ backgroundColor: reaction === 'powerup' ? '#22d3ee' : selected.accent }} />
                  {av ? (
                    <img
                      src={av.url}
                      alt={selected.name}
                      className="relative w-28 h-28 rounded-full object-cover border-4 border-[#ffd60a] shadow-2xl bg-[#060b19]"
                    />
                  ) : (
                    <div
                      className="relative w-24 h-24 rounded-full grid place-items-center text-3xl font-black text-white border-4 border-slate-500 bg-slate-800 shadow-2xl"
                      style={{ fontFamily: 'var(--sgp-display)' }}
                    >
                      {selected.short || selected.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Reaction buttons */}
                <div className="flex gap-2">
                  {(['wave', 'celebrate', 'powerup'] as const).map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setReaction(rk)}
                      className="px-3 py-1.5 rounded-full bg-[#081634]/90 border border-sky-200/30 text-[10px] font-black uppercase text-white hover:border-amber-300"
                    >
                      {rk === 'powerup' ? 'Power Up' : rk}
                    </button>
                  ))}
                </div>

                <div>
                  <h2 className="font-bold uppercase text-4xl text-white leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
                    {selected.name}
                  </h2>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#a9bce0] mt-1">
                    {selected.sport} • {selected.role} • {selected.team}
                  </div>
                  {selected.tagline && (
                    <div className="text-sm font-bold text-[#ffd60a] mt-1.5">{selected.tagline}</div>
                  )}
                </div>

                {selected.stats.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 w-full">
                    {selected.stats.slice(0, 4).map((st) => (
                      <div key={st.label} className="rounded-2xl bg-[#081634]/90 border border-sky-200/25 p-2.5">
                        <div className="font-bold text-2xl tabular-nums" style={{ color: selected.accent, fontFamily: 'var(--sgp-display)' }}>{st.value}</div>
                        <div className="text-[10px] font-bold uppercase text-[#a9bce0]">{st.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {selected.badges.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {selected.badges.map((b) => (
                      <span key={b} className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-bold">
                        {b}
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
                  <button
                    type="button"
                    onClick={() => setFollowed((f) => ({ ...f, [selected.id]: !f[selected.id] }))}
                    className={`py-3 rounded-2xl font-black text-xs uppercase inline-flex items-center justify-center gap-1.5 border ${
                      followed[selected.id] ? 'bg-pink-500 text-white border-pink-300' : 'bg-[#081634] text-white border-sky-200/35'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${followed[selected.id] ? 'fill-white' : ''}`} />
                    {followed[selected.id] ? 'Following' : 'Follow'} ({(selected.followers + (followed[selected.id] ? 1 : 0)).toLocaleString()})
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadProfilePng(selected, av?.url)}
                    className="py-3 rounded-2xl bg-[#ffd60a] text-[#07122b] font-black text-xs uppercase inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" /> Passport PNG
                  </button>
                </div>
              </div>
            </div>
          );
        })(),
        document.body
      )}

      <ChooseYourIconModal
        open={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        onSelect={(av) => setChosenIconId(av.id)}
      />
    </div>
  );
};

export default AthleteProfileVisitHub;
