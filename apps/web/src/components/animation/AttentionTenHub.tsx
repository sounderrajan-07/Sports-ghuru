import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { SPIN_PRIZES, STATUS_POSTER_KINDS } from '../../lib/proto3Data.js';

type AttKey =
  | 'walkout'
  | 'status'
  | 'birthday'
  | 'jersey'
  | 'auction'
  | 'lastball'
  | 'scratch'
  | 'spin'
  | 'fancam'
  | 'derby';

const ATT_ITEMS: Array<{ key: AttKey; rank: number; title: string; ta: string; desc: string; bg: string }> = [
  { key: 'walkout', rank: 1, title: 'Hero Walkout', ta: 'வீரர் வருகை', desc: 'Spotlight beams + smoke', bg: 'linear-gradient(125deg,#ffd60a,#ff8a00)' },
  { key: 'status', rank: 2, title: 'WhatsApp Status', ta: 'ஸ்டேட்டஸ் போஸ்டர்', desc: 'Downloadable PNG poster', bg: 'linear-gradient(125deg,#00e5a0,#059669)' },
  { key: 'birthday', rank: 3, title: 'Birthday Poster', ta: 'பிறந்தநாள் போஸ்டர்', desc: 'Balloons + cake PNG', bg: 'linear-gradient(125deg,#f472b6,#db2777)' },
  { key: 'jersey', rank: 4, title: 'Jersey Reveal', ta: 'ஜெர்சி திறப்பு', desc: 'Sliding locker doors', bg: 'linear-gradient(125deg,#38bdf8,#2563eb)' },
  { key: 'auction', rank: 5, title: 'Auction SOLD!', ta: 'ஏலம் முடிந்தது', desc: 'Gavel + bid tick-up', bg: 'linear-gradient(125deg,#ffc21c,#b45309)' },
  { key: 'lastball', rank: 6, title: 'Last-Ball Poll', ta: 'கடைசி பந்து', desc: '6 / 4 / Wicket live vote', bg: 'linear-gradient(125deg,#ff5a2e,#b91c1c)' },
  { key: 'scratch', rank: 7, title: 'Scratch Card', ta: 'ஸ்க்ராட்ச் கார்டு', desc: 'Touch canvas reveal', bg: 'linear-gradient(125deg,#a78bfa,#6d28d9)' },
  { key: 'spin', rank: 8, title: 'Spin Wheel', ta: 'சுற்று சக்கரம்', desc: 'Physics prize wheel', bg: 'linear-gradient(125deg,#22d3ee,#0284c7)' },
  { key: 'fancam', rank: 9, title: 'Fan Cam dB', ta: 'ரசிகர் சத்தம்', desc: 'Tap crowd roar meter', bg: 'linear-gradient(125deg,#fb923c,#dc2626)' },
  { key: 'derby', rank: 10, title: 'Derby Clash', ta: 'டெர்பி வாக்கு', desc: 'CSK vs RCB vote bars', bg: 'linear-gradient(125deg,#fde047,#2563eb)' },
];

function downloadPosterPng(filename: string, heading: string, subline: string, accent: string, kicker: string) {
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

  const glow = ctx.createRadialGradient(540, 420, 40, 540, 420, 520);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 960);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(38, 38, 1004, 1274);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 34px Manrope, sans-serif';
  ctx.fillText('SPORTS GHURU', 540, 130);
  ctx.fillStyle = '#a9bce0';
  ctx.font = '700 28px Manrope, sans-serif';
  ctx.fillText(kicker.toUpperCase(), 540, 185);

  ctx.fillStyle = accent;
  ctx.font = '700 96px Oswald, sans-serif';
  ctx.fillText(heading.toUpperCase(), 540, 620);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 40px Manrope, sans-serif';
  ctx.fillText(subline, 540, 710);

  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 28px Manrope, sans-serif';
  ctx.fillText('SHARE YOUR MOMENT • SPORTSGHURU', 540, 1245);

  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}

export const AttentionTenHub: React.FC = () => {
  const [active, setActive] = useState<AttKey | null>(null);
  const [statusKind, setStatusKind] = useState<'mvp' | 'six' | 'century'>('mvp');
  const [auctionPrice, setAuctionPrice] = useState(50);
  const [auctionSold, setAuctionSold] = useState(false);
  const [pollPick, setPollPick] = useState<'six' | 'four' | 'wkt' | null>(null);
  const [scratchRevealed, setScratchRevealed] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelPrize, setWheelPrize] = useState<string | null>(null);
  const [noiseDb, setNoiseDb] = useState(64);
  const [derbyVote, setDerbyVote] = useState<'csk' | 'rcb' | null>(null);
  const [jerseyOpen, setJerseyOpen] = useState(false);

  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef(false);

  // Reset per modal open
  useEffect(() => {
    if (!active) return;
    if (active === 'auction') {
      setAuctionPrice(50);
      setAuctionSold(false);
      let p = 50;
      const iv = window.setInterval(() => {
        p += 25;
        setAuctionPrice(p);
        if (p >= 250) {
          window.clearInterval(iv);
          setAuctionSold(true);
        }
      }, 180);
      return () => window.clearInterval(iv);
    }
    if (active === 'jersey') {
      setJerseyOpen(false);
      const t = window.setTimeout(() => setJerseyOpen(true), 220);
      return () => window.clearTimeout(t);
    }
    if (active === 'lastball') setPollPick(null);
    if (active === 'derby') setDerbyVote(null);
    if (active === 'fancam') {
      setNoiseDb(64);
      const iv = window.setInterval(() => setNoiseDb((v) => Math.max(60, v - 2)), 250);
      return () => window.clearInterval(iv);
    }
    if (active === 'spin') {
      setWheelPrize(null);
      setWheelSpinning(false);
    }
    if (active === 'scratch') {
      setScratchRevealed(false);
      const t = window.setTimeout(() => {
        const c = scratchCanvasRef.current;
        if (!c) return;
        const ctx = c.getContext('2d')!;
        ctx.globalCompositeOperation = 'source-over';
        const g = ctx.createLinearGradient(0, 0, c.width, c.height);
        g.addColorStop(0, '#94a3b8');
        g.addColorStop(0.5, '#cbd5e1');
        g.addColorStop(1, '#64748b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 20px Manrope, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SCRATCH HERE TO REVEAL', c.width / 2, c.height / 2 + 7);
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [active]);

  const handleScratchMove = (clientX: number, clientY: number) => {
    const c = scratchCanvasRef.current;
    if (!c || scratchRevealed) return;
    const rect = c.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * c.width;
    const y = ((clientY - rect.top) / rect.height) * c.height;
    const ctx = c.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  };

  const handleSpin = () => {
    if (wheelSpinning) return;
    setWheelSpinning(true);
    setWheelPrize(null);
    const idx = Math.floor(Math.random() * SPIN_PRIZES.length);
    const next = wheelDeg + 360 * 5 + (360 - (idx * 45 + 22.5));
    setWheelDeg(next);
    window.setTimeout(() => {
      setWheelSpinning(false);
      setWheelPrize(SPIN_PRIZES[idx].label);
    }, 3200);
  };

  const currentItem = ATT_ITEMS.find((i) => i.key === active);
  const st = STATUS_POSTER_KINDS[statusKind];

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-bold uppercase text-xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
          SG Attention Top 10
        </h2>
        <p className="text-[11px] font-semibold text-[#a9bce0] mt-0.5">
          Interactive viral &amp; fan-engagement experiences
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 max-h-[56vh] overflow-y-auto pr-0.5">
        {ATT_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActive(item.key)}
            className="rounded-2xl p-3 text-left text-white shadow-lg border border-white/20 active:scale-[0.97] transition flex flex-col gap-1"
            style={{ background: item.bg }}
          >
            <span className="inline-flex self-start px-2 py-0.5 rounded-full bg-black/30 text-[10px] font-black uppercase">
              Rank #{item.rank}
            </span>
            <span className="font-bold uppercase text-base leading-tight text-white drop-shadow" style={{ fontFamily: 'var(--sgp-display)' }}>
              {item.title}
            </span>
            <span className="text-[11px] font-bold text-white/95" lang="ta">{item.ta}</span>
            <span className="text-[10px] font-semibold text-white/80">{item.desc}</span>
          </button>
        ))}
      </div>

      {active && currentItem && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          className="sg-proto-takeover"
          onKeyDown={(e) => { if (e.key === 'Escape') setActive(null); }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setActive(null)}
            className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-[#081634]/90 border border-sky-200/40 text-white grid place-items-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative z-10 h-full overflow-y-auto flex flex-col items-center justify-center px-5 py-12 text-center max-w-md mx-auto gap-4">
            <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              SG Attention Top 10 • Rank #{currentItem.rank}
            </span>
            <h2 className="font-bold uppercase text-4xl text-[#ffd60a] leading-none" style={{ fontFamily: 'var(--sgp-display)' }}>
              {currentItem.title}
            </h2>
            <div className="text-lg font-bold text-white" lang="ta">{currentItem.ta}</div>

            {/* 1. WALKOUT */}
            {active === 'walkout' && (
              <div className="relative w-full rounded-3xl overflow-hidden border border-amber-300/50 bg-[#050d22] p-8 flex flex-col items-center gap-3">
                <div className="sg-proto-floodlights" aria-hidden="true"><i /><i /></div>
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#ffe45c] to-[#ff8a00] text-[#07122b] grid place-items-center font-black text-3xl border-4 border-white shadow-2xl animate-bounce" style={{ fontFamily: 'var(--sgp-display)' }}>
                  RG
                </div>
                <div className="font-bold uppercase text-3xl text-white" style={{ fontFamily: 'var(--sgp-display)' }}>R. Gaikwad</div>
                <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">Captain • Opener • Entering the arena</div>
              </div>
            )}

            {/* 2. WHATSAPP STATUS POSTER */}
            {active === 'status' && (
              <div className="w-full space-y-3">
                <div className="flex justify-center gap-2">
                  {(['mvp', 'six', 'century'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setStatusKind(k)}
                      className={`px-3 py-1 rounded-full text-xs font-black uppercase border ${statusKind === k ? 'bg-[#00e5a0] text-[#07122b] border-[#00e5a0]' : 'bg-[#081634] text-slate-300 border-slate-700'}`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div className="mx-auto w-60 rounded-[28px] border-4 border-slate-700 bg-gradient-to-b from-[#0c2150] to-[#040c20] p-5 text-center space-y-3 shadow-2xl">
                  <div className="flex gap-1">
                    <span className="h-1 flex-1 rounded bg-white" />
                    <span className="h-1 flex-1 rounded bg-white/30" />
                    <span className="h-1 flex-1 rounded bg-white/30" />
                  </div>
                  <div className="text-[10px] font-black tracking-[0.2em] text-amber-300 uppercase">Sports Ghuru</div>
                  <div className="font-bold uppercase text-3xl text-[#00e5a0] leading-tight" style={{ fontFamily: 'var(--sgp-display)' }}>{st.head}</div>
                  <div className="text-xs font-bold text-slate-200">{st.line}</div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPosterPng(`sg-status-${st.file}.png`, st.head, st.line, '#00e5a0', 'WhatsApp Status Poster')}
                  className="px-5 py-3 rounded-2xl bg-[#00e5a0] text-[#07122b] font-black text-sm inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download Status PNG
                </button>
              </div>
            )}

            {/* 3. BIRTHDAY POSTER */}
            {active === 'birthday' && (
              <div className="w-full space-y-3">
                <div className="rounded-3xl bg-gradient-to-b from-pink-950/70 to-[#07122b] border border-pink-400/50 p-6 space-y-2">
                  <div className="text-4xl">🎂🎈🎉</div>
                  <div className="font-bold uppercase text-3xl text-pink-300" style={{ fontFamily: 'var(--sgp-display)' }}>Happy Birthday!</div>
                  <div className="text-base font-black text-white">R. Jadeja • Sports Ghuru Star</div>
                  <div className="text-xs font-bold text-pink-200">Wishing more sixes, wickets &amp; trophies!</div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPosterPng('sg-birthday-poster.png', 'Happy Birthday!', 'R. Jadeja • Sports Ghuru Star', '#f472b6', 'Birthday Poster')}
                  className="px-5 py-3 rounded-2xl bg-pink-500 text-white font-black text-sm inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download Birthday PNG
                </button>
              </div>
            )}

            {/* 4. JERSEY REVEAL */}
            {active === 'jersey' && (
              <div className="relative w-full h-56 rounded-3xl overflow-hidden border border-sky-300/40 bg-[#081634] flex items-center justify-center">
                <div className="text-center space-y-1">
                  <div className="text-5xl font-black text-[#ffd60a]" style={{ fontFamily: 'var(--sgp-display)' }}>#07</div>
                  <div className="text-2xl font-bold uppercase text-white" style={{ fontFamily: 'var(--sgp-display)' }}>CAPTAIN</div>
                  <div className="text-xs font-extrabold text-cyan-300 uppercase">New Season Match Kit</div>
                </div>
                <div
                  className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#0c2150] to-[#1e3a8a] border-r-2 border-amber-300 transition-transform duration-700 ease-out"
                  style={{ transform: jerseyOpen ? 'translateX(-100%)' : 'translateX(0)' }}
                />
                <div
                  className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-[#0c2150] to-[#1e3a8a] border-l-2 border-amber-300 transition-transform duration-700 ease-out"
                  style={{ transform: jerseyOpen ? 'translateX(100%)' : 'translateX(0)' }}
                />
              </div>
            )}

            {/* 5. AUCTION SOLD! */}
            {active === 'auction' && (
              <div className="w-full rounded-3xl bg-[#1a1300] border-2 border-amber-400/70 p-6 space-y-3">
                <div className={`mx-auto w-14 h-14 rounded-2xl grid place-items-center border-2 ${auctionSold ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-amber-400/15 border-amber-400/60 text-amber-300'}`}>
                  <span className="text-xs font-black uppercase tracking-wider">{auctionSold ? 'SOLD' : 'BID'}</span>
                </div>
                <div className="font-bold uppercase text-5xl text-[#ffd60a] tabular-nums" style={{ fontFamily: 'var(--sgp-display)' }}>
                  ₹{auctionPrice}L
                </div>
                <div className={`text-2xl font-black uppercase tracking-wider ${auctionSold ? 'text-[#00e5a0]' : 'text-slate-300'}`}>
                  {auctionSold ? 'SOLD TO CHENNAI!' : 'Going once… going twice…'}
                </div>
              </div>
            )}

            {/* 6. LAST-BALL POLL */}
            {active === 'lastball' && (
              <div className="w-full space-y-3">
                <div className="text-sm font-black text-amber-300">Need 6 off 1 ball — What happens next?</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { k: 'six', label: 'SIX!', pct: 62, c: '#ffd60a' },
                    { k: 'four', label: 'FOUR', pct: 21, c: '#00e5a0' },
                    { k: 'wkt', label: 'WICKET', pct: 17, c: '#ff5a2e' },
                  ] as const).map((o) => (
                    <button
                      key={o.k}
                      type="button"
                      onClick={() => setPollPick(o.k)}
                      className={`p-3 rounded-2xl border-2 font-black text-sm transition ${pollPick === o.k ? 'scale-105 bg-white text-[#07122b]' : 'bg-[#081634] text-white border-white/25'}`}
                      style={pollPick === o.k ? { borderColor: o.c } : undefined}
                    >
                      {o.label}
                      {pollPick && <div className="text-xs mt-1 tabular-nums">{o.pct}%</div>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 7. SCRATCH CARD */}
            {active === 'scratch' && (
              <div className="w-full space-y-2">
                <div className="relative mx-auto w-72 h-40 rounded-2xl overflow-hidden border-2 border-purple-400 bg-gradient-to-br from-amber-500 to-yellow-300 flex items-center justify-center text-[#07122b]">
                  <div className="text-center">
                    <div className="text-xs font-black uppercase">You Unlocked</div>
                    <div className="text-3xl font-black" style={{ fontFamily: 'var(--sgp-display)' }}>500 MVP BONUS!</div>
                  </div>
                  {!scratchRevealed && (
                    <canvas
                      ref={scratchCanvasRef}
                      width={288}
                      height={160}
                      className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
                      onPointerDown={(e) => { paintingRef.current = true; handleScratchMove(e.clientX, e.clientY); }}
                      onPointerMove={(e) => { if (paintingRef.current) handleScratchMove(e.clientX, e.clientY); }}
                      onPointerUp={() => { paintingRef.current = false; }}
                      onPointerCancel={() => { paintingRef.current = false; }}
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setScratchRevealed(true)}
                  className="text-xs font-bold text-purple-300 underline"
                >
                  Reveal instantly
                </button>
              </div>
            )}

            {/* 8. SPIN WHEEL */}
            {active === 'spin' && (
              <div className="flex flex-col items-center gap-3">
                <div className="relative w-64 h-64">
                  <div className="absolute -top-3 left-1/2 -ml-3 z-20 text-2xl text-white drop-shadow">▼</div>
                  <div
                    className="w-full h-full rounded-full border-4 border-white shadow-2xl relative overflow-hidden"
                    style={{
                      background: `conic-gradient(${SPIN_PRIZES.map((p, i) => `${p.color} ${i * 45}deg ${(i + 1) * 45}deg`).join(',')})`,
                      transform: `rotate(${wheelDeg}deg)`,
                      transition: wheelSpinning ? 'transform 3.1s cubic-bezier(.15,.85,.2,1)' : 'none',
                    }}
                  >
                    {SPIN_PRIZES.map((p, i) => (
                      <span
                        key={p.label}
                        className="absolute left-1/2 top-1/2 text-[10px] font-black text-white whitespace-nowrap drop-shadow"
                        style={{ transform: `rotate(${i * 45 + 22.5}deg) translateY(-86px) translateX(-50%)` }}
                      >
                        {p.label}
                      </span>
                    ))}
                  </div>
                </div>
                {wheelPrize && <div className="text-xl font-black text-[#ffd60a]">🎉 Won: {wheelPrize}!</div>}
                <button
                  type="button"
                  disabled={wheelSpinning}
                  onClick={handleSpin}
                  className="px-6 py-3 rounded-2xl bg-[#ffd60a] text-[#07122b] font-black text-sm uppercase disabled:opacity-60"
                >
                  {wheelSpinning ? 'Spinning…' : 'Spin Wheel'}
                </button>
              </div>
            )}

            {/* 9. FAN CAM NOISE METER */}
            {active === 'fancam' && (
              <div className="w-full space-y-4">
                <div className="font-bold text-6xl tabular-nums text-[#ffd60a]" style={{ fontFamily: 'var(--sgp-display)' }}>
                  {noiseDb} <span className="text-2xl text-white">dB</span>
                </div>
                <div className="w-full h-5 rounded-full bg-white/15 overflow-hidden border border-white/25">
                  <div
                    className="h-full transition-all duration-150 rounded-full"
                    style={{
                      width: `${Math.min(100, ((noiseDb - 50) / 80) * 100)}%`,
                      background: 'linear-gradient(90deg, #00e5a0, #ffd60a, #ff5a2e)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setNoiseDb((v) => Math.min(128, v + 7))}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#ff8a00] to-[#ff4d2e] text-white font-black text-lg uppercase active:scale-95 transition"
                >
                  TAP TO ROAR! 📣
                </button>
              </div>
            )}

            {/* 10. DERBY CLASH */}
            {active === 'derby' && (
              <div className="w-full space-y-3">
                <div className="grid grid-cols-2 gap-3 items-center">
                  <button
                    type="button"
                    onClick={() => setDerbyVote('csk')}
                    className={`p-5 rounded-2xl border-2 font-black text-2xl transition ${derbyVote === 'csk' ? 'scale-105 border-white shadow-2xl' : 'border-amber-300/60'}`}
                    style={{ background: 'linear-gradient(135deg,#ffe45c,#ffb300)', color: '#07122b', fontFamily: 'var(--sgp-display)' }}
                  >
                    CSK
                    {derbyVote && <div className="text-sm font-black mt-1">58%</div>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDerbyVote('rcb')}
                    className={`p-5 rounded-2xl border-2 font-black text-2xl transition ${derbyVote === 'rcb' ? 'scale-105 border-white shadow-2xl' : 'border-red-400/60'}`}
                    style={{ background: 'linear-gradient(135deg,#ff7a5c,#d81f26)', color: '#ffffff', fontFamily: 'var(--sgp-display)' }}
                  >
                    RCB
                    {derbyVote && <div className="text-sm font-black mt-1">42%</div>}
                  </button>
                </div>
                {derbyVote && <div className="text-sm font-bold text-[#00e5a0]">Vote locked for {derbyVote.toUpperCase()}! ⚡</div>}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default AttentionTenHub;
