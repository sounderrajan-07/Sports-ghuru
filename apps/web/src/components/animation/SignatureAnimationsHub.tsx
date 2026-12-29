import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCw, X } from 'lucide-react';
import {
  CORE_SIGNATURE_IDS,
  MEGA_SIGNATURES,
  getMegaIconSvg,
  type MegaSignatureSpec,
} from '../../lib/proto3Data.js';

interface PlayableSignature {
  id: string;
  cat: string;
  word: string;
  ta: string;
  hero: string;
  tamil: string;
  sub: string;
  pill: string;
  chip: string;
  a: string;
  a2: string;
  ink?: string;
  icon: string;
  mode: MegaSignatureSpec['mode'];
  main?: string;
  orbit?: number;
  orbitIcon?: string;
  row?: [number, string];
  side?: [string, string];
  num?: [number, number] | [number, number, string];
  numFormat?: 'countdown';
  countPill?: [number, number, string];
  isCore?: boolean;
}

const CORE_META_MAP: Record<string, Partial<PlayableSignature>> = {
  'sig-intro': { cat: 'cricket', hero: 'Sports Ghuru', pill: 'SIGNATURE INTRO', chip: 'Feel the speed!', a: '#ff5a2e', a2: '#d81f26', icon: 'ball', mode: 'spin', row: [5, 'star'] },
  'sig-fire': { cat: 'fans', hero: 'On Fire!', pill: '5-MATCH STREAK', chip: 'Thadai illa!', a: '#ff8a00', a2: '#ff4d2e', icon: 'flame', mode: 'rise', row: [5, 'flame'] },
  'sig-level': { cat: 'fans', hero: 'Level Up!', pill: 'BADGE UNLOCKED', chip: 'XP +500!', a: '#ffd60a', a2: '#ff8a00', icon: 'shield', mode: 'count', num: [1, 12], side: ['star', 'bolt'] },
  'sig-crown': { cat: 'fans', hero: 'MVP Crown!', pill: 'PLAYER OF THE MATCH', chip: 'King moment!', a: '#ffc21c', a2: '#b45309', icon: 'crown', mode: 'rise', row: [5, 'star'] },
  'sig-follow': { cat: 'fans', hero: 'Thank You!', pill: '+100 FANS JOINED', chip: 'Anbu overload!', a: '#ec4899', a2: '#9d174d', icon: 'heart', mode: 'rain', row: [6, 'heart'] },
  'sig-trophy': { cat: 'fans', hero: 'Champions!', pill: 'TROPHY LIFT', chip: 'Cup nammadhu!', a: '#ffd60a', a2: '#d99a00', icon: 'trophy', mode: 'orbit', orbit: 6, orbitIcon: 'star' },
  'sig-century': { cat: 'cricket', hero: 'Century 100!', pill: '100 RUNS • SALUTE', chip: 'Bat raise!', a: '#ffc21c', a2: '#ff8a00', icon: 'bat', mode: 'count', num: [0, 100], side: ['bat', 'ball'] },
  'sig-hattrick': { cat: 'cricket', hero: 'Hat-trick!', pill: '3 BALLS • 3 WICKETS', chip: 'Timber x3!', a: '#ff5a2e', a2: '#d81f26', icon: 'stumps', mode: 'orbit', orbit: 3, orbitIcon: 'ballW' },
  'sig-golden': { cat: 'football', hero: 'Golden Boot!', pill: 'TOP SCORER', chip: 'Goal machine!', a: '#f9a825', a2: '#b26a00', icon: 'boot', mode: 'rise', row: [5, 'star'] },
  'sig-superover': { cat: 'cricket', hero: 'Super Over!', pill: 'ONE OVER TO WIN', chip: 'Heartbeat fast!', a: '#a78bfa', a2: '#7c3aed', icon: 'timer', mode: 'clash', side: ['bolt', 'ball'] },
  'sig-matchpoint': { cat: 'racket', hero: 'Match Point!', pill: 'ONE POINT AWAY', chip: 'Nerve test!', a: '#a3e635', a2: '#65a30d', icon: 'tennis', mode: 'slam', row: [5, 'star'] },
  'sig-comeback': { cat: 'fans', hero: 'Comeback!', pill: 'NEVER GIVE UP', chip: 'Miracle win!', a: '#00e5a0', a2: '#00b8d9', icon: 'rocket', mode: 'rise', row: [5, 'bolt'] },
  'sig-five': { cat: 'cricket', hero: 'Five-for!', pill: '5 WICKET HAUL', chip: 'Bowler show!', a: '#ff5a2e', a2: '#9a3412', icon: 'stumps', mode: 'count', num: [0, 5], side: ['ball', 'stumps'] },
  'sig-three': { cat: 'cricket', hero: '3-Wicket Haul!', pill: 'BOWLING SPELL', chip: 'Key breakthroughs!', a: '#38bdf8', a2: '#2563eb', icon: 'ballW', mode: 'count', num: [0, 3], side: ['ballW', 'stumps'] },
  'sig-super10': { cat: 'kabaddi', hero: 'Super 10!', pill: '10 RAID POINTS', chip: 'Mat king!', a: '#ff8a00', a2: '#d81f26', icon: 'flame', mode: 'count', num: [0, 10], side: ['flame', 'people'] },
  'sig-high5': { cat: 'kabaddi', hero: 'High 5!', pill: '5 TACKLE POINTS', chip: 'Defence boss!', a: '#22d3ee', a2: '#0284c7', icon: 'glove', mode: 'count', num: [0, 5], side: ['shield', 'glove'] },
  'sig-orangecap': { cat: 'cricket', hero: 'Orange Cap!', pill: 'LEADING RUN SCORER', chip: 'Runs machine!', a: '#ff8a00', a2: '#c2410c', icon: 'cap', mode: 'rise', row: [5, 'star'] },
  'sig-purplecap': { cat: 'cricket', hero: 'Purple Cap!', pill: 'LEADING WICKET TAKER', chip: 'Wicket hunter!', a: '#a78bfa', a2: '#6d28d9', icon: 'cap', mode: 'rise', row: [5, 'star'] },
  'sig-allout': { cat: 'kabaddi', hero: 'All Out!', pill: 'OPPONENT WIPED OUT', chip: '+2 bonus!', a: '#ffd60a', a2: '#00e5a0', icon: 'people', mode: 'rain', row: [7, 'bolt'] },
  'sig-clean': { cat: 'football', hero: 'Clean Sheet!', pill: '0 GOALS CONCEDED', chip: 'Wall keeper!', a: '#00e5a0', a2: '#059669', icon: 'glove', mode: 'clash', side: ['glove', 'football'] },
};

const ALL_74: PlayableSignature[] = [
  ...CORE_SIGNATURE_IDS.map((c) => {
    const meta = CORE_META_MAP[c.id] || {};
    return {
      id: c.id,
      cat: meta.cat || 'fans',
      word: c.word,
      ta: c.ta,
      hero: meta.hero || `${c.word}!`,
      tamil: `${c.ta}!`,
      sub: `Sports Ghuru signature celebration — ${c.word}`,
      pill: meta.pill || 'SG SIGNATURE',
      chip: meta.chip || c.word,
      a: meta.a || '#ffd60a',
      a2: meta.a2 || '#ff8a00',
      icon: meta.icon || 'star',
      mode: meta.mode || 'slam',
      orbit: meta.orbit,
      orbitIcon: meta.orbitIcon,
      row: meta.row,
      side: meta.side,
      num: meta.num,
      isCore: true,
    };
  }),
  ...MEGA_SIGNATURES.map((m) => ({ ...m, isCore: false })),
];

const FILTERS = [
  { key: 'all', label: 'All (74)' },
  { key: 'core', label: 'Core (20)' },
  { key: 'cricket', label: 'Cricket' },
  { key: 'kabaddi', label: 'Kabaddi' },
  { key: 'football', label: 'Football' },
  { key: 'racket', label: 'Racket' },
  { key: 'court', label: 'Court' },
  { key: 'speed', label: 'Speed' },
  { key: 'mind', label: 'Mind' },
  { key: 'fans', label: 'Fans' },
];

function stripHtml(raw: string): string {
  return raw.replace(/<[^>]+>/g, '');
}

export const SignatureAnimationsHub: React.FC = () => {
  const [filter, setFilter] = useState('all');
  const [active, setActive] = useState<PlayableSignature | null>(null);
  const [countVal, setCountVal] = useState('');
  const [pillVal, setPillVal] = useState('');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const orbitRef = useRef<HTMLDivElement | null>(null);
  const sideLRef = useRef<HTMLDivElement | null>(null);
  const sideRRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const shockRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLHeadingElement | null>(null);
  const tamilRef = useRef<HTMLDivElement | null>(null);
  const subRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const xpFillRef = useRef<HTMLDivElement | null>(null);
  const confettiRef = useRef<HTMLDivElement | null>(null);
  const animsRef = useRef<Animation[]>([]);
  const timersRef = useRef<number[]>([]);
  const rafsRef = useRef<number[]>([]);

  const isRM =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const visible = useMemo(() => {
    if (filter === 'all') return ALL_74;
    if (filter === 'core') return ALL_74.filter((x) => x.isCore);
    return ALL_74.filter((x) => x.cat === filter);
  }, [filter]);

  const clearAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    rafsRef.current.forEach((r) => window.cancelAnimationFrame(r));
    rafsRef.current = [];
    animsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    animsRef.current = [];
    if (confettiRef.current) confettiRef.current.innerHTML = '';
  };

  const playAnim = (sig: PlayableSignature) => {
    clearAll();
    const run = (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      if (!el || typeof (el as HTMLElement).animate !== 'function') return;
      animsRef.current.push((el as HTMLElement).animate(frames, opts));
    };
    const later = (fn: () => void, ms: number) => {
      timersRef.current.push(window.setTimeout(fn, ms));
    };

    if (sig.num) setCountVal(String(sig.num[0]));
    else setCountVal('');

    if (sig.countPill) setPillVal(sig.countPill[2].replace('{v}', String(sig.countPill[0])));
    else setPillVal(sig.pill);

    // Shockwave + Hero
    run(shockRef.current, [{ transform: 'scale(.2)', opacity: 0.9 }, { transform: 'scale(2.4)', opacity: 0 }], {
      duration: 720, delay: 140, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both',
    });

    // Main icon choreography by mode
    if (sig.mode === 'spin') {
      run(mainRef.current, isRM
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: 'scale(.3) rotate(-220deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(12deg)', opacity: 1, offset: 0.65 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }],
        { duration: isRM ? 360 : 720, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    } else if (sig.mode === 'rise') {
      run(mainRef.current, [{ transform: 'translateY(80px) scale(.7)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.06)', opacity: 1, offset: 0.68 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 360 : 680, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    } else if (sig.mode === 'orbit') {
      run(mainRef.current, [{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 540, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      if (!isRM) {
        run(orbitRef.current, [{ transform: 'rotate(0deg)', opacity: 0 }, { transform: 'rotate(180deg)', opacity: 1, offset: 0.35 }, { transform: 'rotate(360deg)', opacity: 1 }],
          { duration: 2200, easing: 'ease-out', fill: 'both' }
        );
      }
    } else if (sig.mode === 'clash') {
      run(mainRef.current, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 520, delay: 160, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      run(sideLRef.current, [{ transform: 'translateX(-110px) rotate(-25deg)', opacity: 0 }, { transform: 'translateX(0) rotate(0deg)', opacity: 1 }],
        { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      run(sideRRef.current, [{ transform: 'translateX(110px) rotate(25deg)', opacity: 0 }, { transform: 'translateX(0) rotate(0deg)', opacity: 1 }],
        { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    } else {
      run(mainRef.current, [{ transform: 'scale(1.9) translateY(-28px)', opacity: 0 }, { transform: 'scale(.94) translateY(0)', opacity: 1, offset: 0.56 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: isRM ? 360 : 560, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
    }

    if (sig.side && sig.mode !== 'clash') {
      run(sideLRef.current, [{ transform: 'translateX(-50px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 460, delay: 120, fill: 'both' });
      run(sideRRef.current, [{ transform: 'translateX(50px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 460, delay: 120, fill: 'both' });
    }

    // Stagger row icons
    if (rowRef.current) {
      Array.from(rowRef.current.children).forEach((el, i) => {
        run(el, [{ transform: sig.mode === 'rain' ? 'translateY(-40px) scale(.6)' : 'translateY(26px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], {
          duration: 420, delay: 220 + i * 75, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'both',
        });
      });
    }

    // Hero text slam
    run(heroRef.current, isRM
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: 'translateY(-24px) scale(2)', opacity: 0 }, { transform: 'translateY(0) scale(.94)', opacity: 1, offset: 0.55 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
      { duration: isRM ? 360 : 520, delay: 180, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
    );
    run(tamilRef.current, [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 400, delay: 320, fill: 'both' });
    run(subRef.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 420, delay: 420, fill: 'both' });
    run(pillRef.current, [{ transform: 'scale(.85)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 400, delay: 500, fill: 'both' });
    run(xpFillRef.current, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1100, delay: 380, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' });

    // Count animation
    if (sig.num) {
      const [from, to, suffix] = sig.num;
      later(() => {
        let start: number | null = null;
        const dur = isRM ? 400 : 880;
        const step = (ts: number) => {
          if (start === null) start = ts;
          const p = Math.min(1, (ts - start) / dur);
          const v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
          if (sig.numFormat === 'countdown') setCountVal(v === 0 ? 'GO!' : String(v));
          else setCountVal(`${v}${suffix || ''}`);
          if (p < 1) rafsRef.current.push(window.requestAnimationFrame(step));
        };
        rafsRef.current.push(window.requestAnimationFrame(step));
      }, 240);
    }

    if (sig.countPill) {
      const [from, to, tpl] = sig.countPill;
      later(() => {
        let start: number | null = null;
        const dur = isRM ? 400 : 900;
        const step = (ts: number) => {
          if (start === null) start = ts;
          const p = Math.min(1, (ts - start) / dur);
          const v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
          setPillVal(tpl.replace('{v}', String(v)));
          if (p < 1) rafsRef.current.push(window.requestAnimationFrame(step));
        };
        rafsRef.current.push(window.requestAnimationFrame(step));
      }, 420);
    }

    // Confetti burst
    if (!isRM && confettiRef.current) {
      const colors = [sig.a, sig.a2, '#ffffff', '#ffd60a'];
      const h = stageRef.current?.clientHeight || window.innerHeight;
      for (let i = 0; i < 42; i++) {
        const el = document.createElement('span');
        el.className = 'sg-proto-confetti';
        const sz = 6 + Math.random() * 6;
        el.style.left = `${Math.random() * 100}%`;
        el.style.width = `${sz}px`;
        el.style.height = `${sz * (0.5 + Math.random() * 0.8)}px`;
        el.style.background = colors[i % colors.length];
        if (Math.random() > 0.7) el.style.borderRadius = '50%';
        confettiRef.current.appendChild(el);
        run(el, [
          { transform: 'translate3d(0,-6vh,0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${(Math.random() - 0.5) * 140}px,${h + 70}px,0) rotate(${(Math.random() - 0.5) * 800}deg)`, opacity: 0.9 },
        ], { duration: 1450 + Math.random() * 900, delay: 150 + Math.random() * 320, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' });
      }
    }
  };

  useEffect(() => {
    if (!active) { clearAll(); return; }
    const t = window.setTimeout(() => playAnim(active), 30);
    return () => { window.clearTimeout(t); clearAll(); };
  }, [active]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold uppercase text-xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
            SG Signature Library
          </h2>
          <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">
            {visible.length} of 74 animations • 20 core + 54 sport mega animations
          </p>
        </div>
      </div>

      {/* Category filters */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase border transition ${
              filter === f.key
                ? 'bg-[#ffd60a] text-[#07122b] border-[#ffec9e]'
                : 'bg-[#081634]/80 text-[#a9bce0] border-sky-200/25 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* 2-col tile grid */}
      <div className="grid grid-cols-2 gap-2 max-h-[54vh] overflow-y-auto pr-0.5">
        {visible.map((sig) => (
          <button
            key={sig.id}
            type="button"
            onClick={() => setActive(sig)}
            className="relative overflow-hidden rounded-2xl p-3 text-left flex flex-col gap-1.5 border border-white/15 active:scale-[0.97] transition"
            style={{
              background: `linear-gradient(135deg, ${sig.a}, ${sig.a2})`,
              color: sig.ink || '#07122b',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="w-8 h-8 shrink-0"
                dangerouslySetInnerHTML={{ __html: getMegaIconSvg(sig.icon, sig.a, sig.a2) }}
              />
              {sig.isCore && (
                <span className="px-1.5 py-0.5 rounded bg-black/25 text-white text-[9px] font-black uppercase">
                  Core
                </span>
              )}
            </div>
            <div className="font-bold uppercase text-sm leading-tight" style={{ fontFamily: 'var(--sgp-display)' }}>
              {sig.word}
            </div>
            <div className="text-[11px] font-bold opacity-85 truncate" lang="ta">
              {sig.ta}
            </div>
          </button>
        ))}
      </div>

      {/* Full-screen Signature Takeover Portal */}
      {active && typeof document !== 'undefined' && createPortal(
        <div
          ref={stageRef}
          role="dialog"
          aria-modal="true"
          onClick={() => setActive(null)}
          onKeyDown={(e) => { if (e.key === 'Escape') setActive(null); }}
          tabIndex={-1}
          className="sg-proto-takeover"
          style={{ '--accent': active.a, '--accent-2': active.a2 } as React.CSSProperties}
        >
          <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
          <div className="sg-proto-rays" style={{ opacity: 0.72 }} aria-hidden="true" />

          <button
            type="button"
            aria-label="Close"
            onClick={(e) => { e.stopPropagation(); setActive(null); }}
            className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-[#081634]/90 border border-sky-200/40 text-white grid place-items-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-6 py-10 max-w-md mx-auto">
            <div className="relative flex items-center justify-center w-52 h-52 mb-3">
              <div
                ref={shockRef}
                className="absolute inset-4 rounded-full border-4 pointer-events-none"
                style={{ borderColor: active.a, opacity: 0 }}
              />

              {active.orbit && (
                <div ref={orbitRef} className="absolute inset-0 pointer-events-none">
                  {Array.from({ length: active.orbit }).map((_, i) => {
                    const deg = (360 / active.orbit!) * i;
                    return (
                      <div
                        key={i}
                        className="absolute left-1/2 top-1/2 w-8 h-8 -ml-4 -mt-4"
                        style={{ transform: `rotate(${deg}deg) translateY(-86px) rotate(-${deg}deg)` }}
                        dangerouslySetInnerHTML={{ __html: getMegaIconSvg(active.orbitIcon || 'star', active.a, active.a2) }}
                      />
                    );
                  })}
                </div>
              )}

              {active.side && (
                <>
                  <div
                    ref={sideLRef}
                    className="absolute left-0 w-12 h-12"
                    dangerouslySetInnerHTML={{ __html: getMegaIconSvg(active.side[0], active.a, active.a2) }}
                  />
                  <div
                    ref={sideRRef}
                    className="absolute right-0 w-12 h-12"
                    dangerouslySetInnerHTML={{ __html: getMegaIconSvg(active.side[1], active.a, active.a2) }}
                  />
                </>
              )}

              <div ref={mainRef} className="w-28 h-28 flex items-center justify-center">
                {countVal ? (
                  <div
                    className="font-bold tabular-nums leading-none"
                    style={{
                      fontFamily: 'var(--sgp-display)',
                      fontSize: 'clamp(64px, 20cqw, 92px)',
                      color: active.a,
                      textShadow: `0 0 40px ${active.a}`,
                    }}
                  >
                    {countVal}
                  </div>
                ) : (
                  <div
                    className="w-28 h-28"
                    dangerouslySetInnerHTML={{ __html: getMegaIconSvg(active.main || active.icon, active.a, active.a2) }}
                  />
                )}
              </div>
            </div>

            {active.row && (
              <div ref={rowRef} className="flex items-center justify-center gap-2 mb-3">
                {Array.from({ length: active.row[0] }).map((_, i) => (
                  <span
                    key={i}
                    className="w-7 h-7"
                    dangerouslySetInnerHTML={{ __html: getMegaIconSvg(active.row![1], active.a, active.a2) }}
                  />
                ))}
              </div>
            )}

            <h2
              ref={heroRef}
              className="font-bold uppercase leading-none"
              style={{
                fontFamily: 'var(--sgp-display)',
                fontSize: active.hero.length > 12 ? 'clamp(36px, 11cqw, 56px)' : 'clamp(48px, 14cqw, 72px)',
                color: active.a,
                textShadow: `0 0 42px ${active.a}, 0 6px 0 rgba(0,0,0,0.4)`,
              }}
            >
              {active.hero}
            </h2>

            <div ref={tamilRef} className="text-xl font-bold text-white mt-2" lang="ta">
              {active.tamil}
            </div>

            <div ref={pillRef} className="mt-3 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider text-[#07122b]" style={{ backgroundColor: active.a }}>
              {pillVal || active.pill}
            </div>

            <p ref={subRef} className="mt-3 text-sm font-semibold text-[#dbe8ff] max-w-xs">
              {stripHtml(active.sub)}
            </p>

            {/* XP Bar */}
            <div className="mt-4 w-full max-w-xs rounded-full h-2.5 bg-white/15 overflow-hidden border border-white/20">
              <div
                ref={xpFillRef}
                className="h-full origin-left rounded-full"
                style={{ background: `linear-gradient(90deg, ${active.a}, #ffffff)` }}
              />
            </div>

            <div className="mt-5 flex gap-3" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => playAnim(active)}
                className="px-4 py-2.5 rounded-xl bg-[#081634]/90 border border-sky-200/40 text-white text-xs font-black uppercase inline-flex items-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" /> Replay
              </button>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="px-5 py-2.5 rounded-xl text-[#07122b] text-xs font-black uppercase"
                style={{ backgroundColor: active.a }}
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default SignatureAnimationsHub;
