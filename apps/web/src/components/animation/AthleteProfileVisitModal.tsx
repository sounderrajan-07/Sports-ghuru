import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Heart, X } from 'lucide-react';
import { LIVING_ATHLETES, type LivingAthleteProfile } from '../../lib/proto3Data.js';

function downloadProfilePng(a: LivingAthleteProfile) {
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

  ctx.fillStyle = a.accent;
  ctx.beginPath();
  ctx.arc(540, 380, 135, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#07122b';
  ctx.font = '700 110px Oswald, sans-serif';
  ctx.fillText(a.short || a.name.slice(0, 2).toUpperCase(), 540, 418);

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
  const [visits, setVisits] = useState(142);

  useEffect(() => {
    if (!selected) return;
    const iv = window.setInterval(() => setVisits((v) => v + Math.floor(Math.random() * 3)), 2200);
    return () => window.clearInterval(iv);
  }, [selected]);

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-bold uppercase text-xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
          Living Athlete Visits
        </h2>
        <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">
          Aura burst • Form bars • Follow heart • Passport PNG
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {LIVING_ATHLETES.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setSelected(a)}
            className="rounded-2xl bg-[#081634]/90 border border-sky-200/30 p-3 text-left flex flex-col gap-2 hover:border-amber-300/60 active:scale-[0.97] transition"
          >
            <div
              className="w-12 h-12 rounded-full grid place-items-center font-black text-lg text-[#07122b] border-2 border-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${a.accent}, ${a.accent2})`, fontFamily: 'var(--sgp-display)' }}
            >
              {a.short || a.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="font-bold uppercase text-base text-white leading-tight" style={{ fontFamily: 'var(--sgp-display)' }}>{a.name}</div>
              <div className="text-[10.5px] font-bold text-[#a9bce0] mt-0.5">{a.sport} • {a.team}</div>
            </div>
          </button>
        ))}
      </div>

      {selected && typeof document !== 'undefined' && createPortal(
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
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-400/50 text-red-200 text-[11px] font-black uppercase">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> {visits} live visiting profile
            </span>

            <div className="relative">
              <span className="absolute -inset-3 rounded-full blur-xl opacity-60 animate-pulse" style={{ backgroundColor: selected.accent }} />
              <div
                className="relative w-24 h-24 rounded-full grid place-items-center text-3xl font-black text-[#07122b] border-4 border-white shadow-2xl"
                style={{ background: `linear-gradient(135deg, ${selected.accent}, ${selected.accent2})`, fontFamily: 'var(--sgp-display)' }}
              >
                {selected.short || selected.name.slice(0, 2).toUpperCase()}
              </div>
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

            {selected.form.length > 0 && (
              <div className="w-full rounded-2xl bg-[#081634]/90 border border-sky-200/25 p-3">
                <div className="text-[10px] font-black uppercase text-[#a9bce0] mb-2 text-left">Recent Form</div>
                <div className="flex items-end justify-between gap-2 h-14">
                  {selected.form.map((val, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <div
                        className="w-full rounded-t-md transition-all duration-500"
                        style={{
                          height: `${Math.max(15, Math.min(100, val))}%`,
                          background: `linear-gradient(180deg, ${selected.accent}, ${selected.accent2})`,
                        }}
                      />
                    </div>
                  ))}
                </div>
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
                onClick={() => downloadProfilePng(selected)}
                className="py-3 rounded-2xl bg-[#ffd60a] text-[#07122b] font-black text-xs uppercase inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Passport PNG
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default AthleteProfileVisitHub;
