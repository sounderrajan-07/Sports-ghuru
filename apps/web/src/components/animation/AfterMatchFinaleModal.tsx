import React, { useEffect, useRef, useState } from 'react';
import '../../styles/celebration-prototype.css';
import { createPortal } from 'react-dom';
import { finaleTotal, type FinaleData } from '../../lib/finaleData.js';
import {
  saveScorecardBlob,
  scorecardPosterBlob,
  shareScorecardPoster,
} from '../../lib/finaleScorecardCanvas.js';

interface AfterMatchFinaleModalProps {
  open: boolean;
  data: FinaleData | null;
  embedded?: boolean;
  onClose: () => void;
}

type FinalePhase = 'win' | 'mvp' | 'card';

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function vibrate(pattern: number[]) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  } catch {}
}

const TrophyIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M5 3h14v2h3v3a5 5 0 0 1-5 5h-.42A6 6 0 0 1 13 16.92V19h4v2H7v-2h4v-2.08A6 6 0 0 1 7.42 13H7a5 5 0 0 1-5-5V5h3V3Zm0 4H4v1a3 3 0 0 0 3 3V7Zm14 0v4a3 3 0 0 0 3-3V7h-3Z" />
  </svg>
);

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M11 3h2v10.6l3.6-3.6L18 11.4l-6 6-6-6 1.4-1.4L11 13.6V3ZM5 19h14v2.5H5V19Z" transform="translate(0,-1)" />
  </svg>
);

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18 16.1a3 3 0 0 0-2 .8L8.9 12.7a3.3 3.3 0 0 0 0-1.4l7-4.1a3 3 0 1 0-.9-1.7l-7 4.1a3 3 0 1 0 0 4.8l7.1 4.2a3 3 0 1 0 2.9-2.5Z" />
  </svg>
);

/**
 * 3-Phase After-Match Finale Ceremony (Win -> MVP Points Calculation -> Downloadable 1080x1350 Scorecard PNG).
 * Works embedded inside the demo phone frame OR as a full-screen portal on completed live matches.
 */
export const AfterMatchFinaleModal: React.FC<AfterMatchFinaleModalProps> = ({
  open,
  data,
  embedded = false,
  onClose,
}) => {
  const [phase, setPhase] = useState<FinalePhase>('win');
  const [statusText, setStatusText] = useState('');
  const [busy, setBusy] = useState(false);

  const rootRef = useRef<HTMLElement | null>(null);
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const confettiRef = useRef<HTMLDivElement | null>(null);
  const trophyRef = useRef<HTMLDivElement | null>(null);
  const kickerRef = useRef<HTMLDivElement | null>(null);
  const winnerRef = useRef<HTMLHeadingElement | null>(null);
  const tamilRef = useRef<HTMLDivElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const marginRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const mvpBadgeRef = useRef<HTMLDivElement | null>(null);
  const mvpAvatarRef = useRef<HTMLDivElement | null>(null);
  const mvpNameRef = useRef<HTMLDivElement | null>(null);
  const mvpMetaRef = useRef<HTMLDivElement | null>(null);
  const mvpHeadlineRef = useRef<HTMLDivElement | null>(null);
  const mvpPointsLineRef = useRef<HTMLDivElement | null>(null);
  const mvpPointsNumRef = useRef<HTMLSpanElement | null>(null);
  const mvpBreakdownRef = useRef<HTMLDivElement | null>(null);
  const mvpRowsRef = useRef<HTMLDivElement | null>(null);
  const mvpActionsRef = useRef<HTMLDivElement | null>(null);
  const cardPreviewRef = useRef<HTMLDivElement | null>(null);
  const cardActionsRef = useRef<HTMLDivElement | null>(null);

  const timersRef = useRef<number[]>([]);
  const animsRef = useRef<Animation[]>([]);
  const rafsRef = useRef<number[]>([]);
  const tokenRef = useRef(0);
  const phaseRef = useRef<FinalePhase>('win');
  phaseRef.current = phase;

  const isRM =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const clearAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    rafsRef.current.forEach((r) => window.cancelAnimationFrame(r));
    rafsRef.current = [];
    animsRef.current.forEach((a) => { try { a.cancel(); } catch {} });
    animsRef.current = [];
    if (confettiRef.current) confettiRef.current.innerHTML = '';
  };

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timersRef.current.push(t);
    return t;
  };
  const runAnim = (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
    const a = (el as HTMLElement).animate(frames, opts);
    animsRef.current.push(a);
    return a;
  };
  const rise = (el: Element | null, delay: number, fromY = 24) => {
    runAnim(el, [{ transform: `translateY(${fromY}px)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], {
      duration: isRM ? 360 : 520, delay, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both',
    });
  };
  const countUp = (el: HTMLElement | null, from: number, to: number, duration: number, delay: number) => {
    if (!el) return;
    if (from === to) { el.textContent = String(to); return; }
    later(() => {
      let start: number | null = null;
      const step = (ts: number) => {
        if (start === null) start = ts;
        const p = Math.min(1, (ts - start) / duration);
        el.textContent = String(Math.round(from + (to - from) * easeOut(p)));
        if (p < 1) rafsRef.current.push(window.requestAnimationFrame(step));
      };
      rafsRef.current.push(window.requestAnimationFrame(step));
    }, delay);
  };
  const confetti = (colors: string[], count: number) => {
    if (isRM || !confettiRef.current) return;
    const h = rootRef.current?.clientHeight || window.innerHeight;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'sg-proto-confetti';
      const size = 7 + Math.random() * 7;
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${size}px`;
      p.style.height = `${size * (0.45 + Math.random() * 0.9)}px`;
      p.style.background = colors[i % colors.length];
      if (Math.random() > 0.72) p.style.borderRadius = '50%';
      confettiRef.current.appendChild(p);
      runAnim(
        p,
        [
          { transform: 'translate3d(0,-6vh,0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${(Math.random() - 0.5) * 150}px,${h + 90}px,0) rotate(${(Math.random() - 0.5) * 900}deg)`, opacity: 0.9 },
        ],
        { duration: 1650 + Math.random() * 1050, delay: Math.random() * 380, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' }
      );
    }
  };

  const playWinPhase = (d: FinaleData) => {
    tokenRef.current += 1;
    const tok = tokenRef.current;
    setPhase('win');
    phaseRef.current = 'win';
    setStatusText('');

    later(() => {
      if (tokenRef.current !== tok) return;
      runAnim(
        trophyRef.current,
        isRM
          ? [{ transform: 'scale(.92)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [
              { transform: 'translateY(-90px) scale(.6) rotate(-14deg)', opacity: 0 },
              { transform: 'translateY(8px) scale(1.08) rotate(4deg)', opacity: 1, offset: 0.62 },
              { transform: 'translateY(-6px) scale(.97) rotate(-2deg)', opacity: 1, offset: 0.82 },
              { transform: 'translateY(0) scale(1) rotate(0deg)', opacity: 1 },
            ],
        { duration: isRM ? 420 : 760, delay: 60, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' }
      );
      rise(kickerRef.current, 300, 16);
      runAnim(
        raysRef.current,
        [
          { transform: 'scale(.55) rotate(0deg)', opacity: 0 },
          { transform: 'scale(1.05) rotate(10deg)', opacity: 0.95, offset: 0.55 },
          { transform: 'scale(1.14) rotate(22deg)', opacity: 0.72 },
        ],
        { duration: 2600, delay: 380, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      runAnim(
        winnerRef.current,
        isRM
          ? [{ transform: 'scale(1.05)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [
              { transform: 'translateY(-30px) scale(2.4)', opacity: 0 },
              { transform: 'translateY(0) scale(.93)', opacity: 1, offset: 0.52 },
              { transform: 'translateY(-5px) scale(1.045)', opacity: 1, offset: 0.74 },
              { transform: 'translateY(0) scale(1)', opacity: 1 },
            ],
        { duration: isRM ? 420 : 560, delay: 420, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      if (!isRM) {
        runAnim(flashRef.current, [{ opacity: 0 }, { opacity: 0.32, offset: 0.3 }, { opacity: 0 }], {
          duration: 340, delay: 540, easing: 'ease-out', fill: 'both',
        });
        runAnim(
          shakeRef.current,
          [
            { transform: 'translate(0,0)' },
            { transform: 'translate(-7px,4px)', offset: 0.25 },
            { transform: 'translate(6px,-4px)', offset: 0.5 },
            { transform: 'translate(-3px,2px)', offset: 0.75 },
            { transform: 'translate(0,0)' },
          ],
          { duration: 320, delay: 550, easing: 'ease-out', fill: 'both' }
        );
      }
      rise(tamilRef.current, 620, 18);
      rise(resultRef.current, 800, 26);
      rise(marginRef.current, 950, 18);
      rise(hintRef.current, 1250, 14);
      later(() => {
        vibrate([40, 50, 40, 50, 110]);
        confetti(d.confetti, 110);
      }, isRM ? 200 : 580);
      later(() => confetti(d.confetti, 48), 1250);
      later(() => {
        if (tokenRef.current === tok && phaseRef.current === 'win') goToMvp(d);
      }, isRM ? 2400 : 3200);
    }, 30);
  };

  const goToMvp = (d: FinaleData) => {
    tokenRef.current += 1;
    const tok = tokenRef.current;
    setPhase('mvp');
    phaseRef.current = 'mvp';
    const total = finaleTotal(d);

    later(() => {
      if (tokenRef.current !== tok) return;
      runAnim(
        mvpBadgeRef.current,
        isRM
          ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [{ transform: 'translateY(-44px) scale(1.5)', opacity: 0 }, { transform: 'translateY(4px) scale(.95)', opacity: 1, offset: 0.62 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 380 : 540, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both' }
      );
      runAnim(
        mvpAvatarRef.current,
        isRM
          ? [{ transform: 'scale(.94)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [{ transform: 'translateY(46px) scale(.6)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.1)', opacity: 1, offset: 0.62 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 400 : 620, delay: 140, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'both' }
      );
      runAnim(
        mvpNameRef.current,
        isRM
          ? [{ transform: 'scale(1.04)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
          : [{ transform: 'translateY(24px) scale(1.7)', opacity: 0 }, { transform: 'translateY(0) scale(.96)', opacity: 1, offset: 0.58 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: isRM ? 400 : 540, delay: 320, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }
      );
      rise(mvpMetaRef.current, 520, 16);
      rise(mvpHeadlineRef.current, 610, 16);
      rise(mvpPointsLineRef.current, 700, 20);
      countUp(mvpPointsNumRef.current, 0, total, isRM ? 450 : 850, 760);
      rise(mvpBreakdownRef.current, 900, 26);
      const rows = mvpRowsRef.current ? Array.from(mvpRowsRef.current.children) : [];
      rows.forEach((row, i) => rise(row, 1010 + i * 140, 14));
      rise(mvpActionsRef.current, 1010 + rows.length * 140 + 120, 24);
      later(() => {
        vibrate([35, 45, 90]);
        confetti(d.confetti, 68);
      }, isRM ? 120 : 420);
    }, 30);
  };

  const goToCard = (status?: string) => {
    tokenRef.current += 1;
    const tok = tokenRef.current;
    setPhase('card');
    phaseRef.current = 'card';
    if (status) setStatusText(status);
    later(() => {
      if (tokenRef.current !== tok) return;
      runAnim(
        cardPreviewRef.current,
        [
          { transform: 'translateY(54px) scale(.95)', opacity: 0 },
          { transform: 'translateY(-5px) scale(1.012)', opacity: 1, offset: 0.7 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
        { duration: isRM ? 400 : 600, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'both' }
      );
      rise(cardActionsRef.current, 300, 26);
    }, 30);
  };

  useEffect(() => {
    if (!open || !data) {
      clearAll();
      return;
    }
    clearAll();
    setBusy(false);
    playWinPhase(data);
    rootRef.current?.focus({ preventScroll: true });
    return clearAll;
  }, [open, data]);

  if (!open || !data || typeof document === 'undefined') return null;

  const totalPts = finaleTotal(data);
  const filename = `sports-ghuru-${data.sportKey}-scorecard.png`;

  const handleDownload = async (fromMvp: boolean) => {
    setBusy(true);
    try {
      const blob = await scorecardPosterBlob(data);
      saveScorecardBlob(blob, filename);
      vibrate([25, 40, 25]);
      const msg = 'Scorecard downloaded ✓ — gallery / downloads-la paarunga';
      if (fromMvp) goToCard(msg);
      else {
        setStatusText(msg);
        confetti(data.confetti, 36);
      }
    } catch {
      const msg = 'Download mudiyala — marupadiyum try pannunga';
      if (fromMvp) goToCard(msg);
      else setStatusText(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const res = await shareScorecardPoster(data, filename);
      if (res === 'shared') setStatusText('Share panniyachu ✓');
      else if (res === 'downloaded') setStatusText('Indha device-la share illa — scorecard download panniyachu ✓');
    } catch {
      setStatusText('Share mudiyala — download try pannunga');
    } finally {
      setBusy(false);
    }
  };

  const node = (
    <section
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${data.winner} ${data.result}`}
      data-kind="finale"
      onClick={() => {
        if (phaseRef.current === 'win') goToMvp(data);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      className={`sg-proto-takeover ${embedded ? 'sg-proto-takeover-embedded' : ''}`}
      style={{ '--accent': data.accent, '--accent-2': data.accent2 } as React.CSSProperties}
    >
      <div ref={shakeRef} className="sg-proto-shake">
        <div ref={raysRef} className="sg-proto-rays" aria-hidden="true" />
        <div ref={confettiRef} className="sg-proto-confetti-layer" aria-hidden="true" />
        <div ref={flashRef} className="sg-proto-flash" aria-hidden="true" />

        <div className="sg-proto-finale-scene">
          <div className="sg-proto-floodlights" aria-hidden="true"><i /><i /></div>

          {phase === 'win' && (
            <div className="sg-proto-tap-hint">Tap for MVP</div>
          )}

          {phase !== 'win' && (
            <button
              type="button"
              className="sg-proto-finale-close"
              aria-label="Close after-match celebration"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
            >
              &times;
            </button>
          )}

          {/* Phase 1: Match Win */}
          {phase === 'win' && (
            <div className="sg-proto-finale-phase">
              <div ref={trophyRef} className="sg-proto-finale-trophy" aria-hidden="true">
                <TrophyIcon />
              </div>
              <div ref={kickerRef} className="sg-proto-finale-kicker">{data.kicker}</div>
              <h2
                ref={winnerRef}
                className="sg-proto-finale-winner"
                style={data.winner.length > 8 ? { fontSize: 'clamp(46px, 14cqw, 72px)' } : undefined}
              >
                {data.winner}
              </h2>
              <div ref={tamilRef} className="sg-proto-finale-tamil" lang="ta">{data.tamil}</div>
              <div ref={resultRef} className="sg-proto-finale-result">{data.result}</div>
              <div ref={marginRef} className="sg-proto-finale-margin">{data.margin}</div>
              <div ref={hintRef} className="sg-proto-finale-next-hint">
                MVP reveal varudhu… tap pannalum varum
              </div>
            </div>
          )}

          {/* Phase 2: MVP Reveal with transparent points calculation */}
          {phase === 'mvp' && (
            <div className="sg-proto-finale-phase" onClick={(e) => e.stopPropagation()}>
              <div ref={mvpBadgeRef} className="sg-proto-mvp-badge">
                MVP <span className="ta" lang="ta">• சிறந்த வீரர்</span>
              </div>
              <div ref={mvpAvatarRef} className="sg-proto-mvp-avatar-wrap" aria-hidden="true">
                <svg className="sg-proto-mvp-crown" viewBox="0 0 100 62" fill="currentColor">
                  <path d="M6 54 L14 16 L36 36 L50 8 L64 36 L86 16 L94 54 Z" />
                  <rect x="6" y="54" width="88" height="7" rx="3.5" />
                  <circle cx="14" cy="12" r="6" />
                  <circle cx="50" cy="6" r="6" />
                  <circle cx="86" cy="12" r="6" />
                </svg>
                <div className="sg-proto-mvp-avatar">{data.initials}</div>
              </div>
              <div ref={mvpNameRef} className="sg-proto-mvp-name">{data.mvpName}</div>
              <div ref={mvpMetaRef} className="sg-proto-mvp-meta">{data.mvpMeta}</div>
              <div ref={mvpHeadlineRef} className="sg-proto-mvp-headline">{data.mvpHeadline}</div>
              <div ref={mvpPointsLineRef} className="sg-proto-mvp-points-line">
                <span ref={mvpPointsNumRef} className="sg-proto-mvp-points-num">0</span>
                <span className="sg-proto-mvp-points-label">MVP PTS</span>
              </div>
              <div ref={mvpBreakdownRef} className="sg-proto-mvp-breakdown">
                <div className="sg-proto-mvp-breakdown-title">
                  Points eppadi vandhuchu — full calculation
                </div>
                <div ref={mvpRowsRef}>
                  {data.points.map((p, idx) => (
                    <div key={idx} className="sg-proto-mvp-row">
                      <span className="r-label">{p.label}</span>
                      <span className="r-calc">{p.calc}</span>
                      <span className="r-pts">= {p.pts} pts</span>
                    </div>
                  ))}
                  <div className="sg-proto-mvp-row is-total">
                    <span className="r-label">Total</span>
                    <span className="r-calc">MVP points</span>
                    <span className="r-pts">{totalPts} pts</span>
                  </div>
                </div>
              </div>
              <div ref={mvpActionsRef} className="sg-proto-finale-actions">
                <button
                  type="button"
                  disabled={busy}
                  className="sg-proto-act-btn sg-proto-act-download"
                  onClick={() => handleDownload(true)}
                >
                  <DownloadIcon /> Download
                </button>
                <button
                  type="button"
                  className="sg-proto-act-btn sg-proto-act-outline"
                  onClick={() => goToCard()}
                >
                  View card →
                </button>
              </div>
            </div>
          )}

          {/* Phase 3: Scorecard Preview + Download 1080x1350 PNG + Share */}
          {phase === 'card' && (
            <div className="sg-proto-finale-phase" onClick={(e) => e.stopPropagation()}>
              <div ref={cardPreviewRef} className="sg-proto-sc-preview">
                <div className="sg-proto-sc-brand">
                  <TrophyIcon />
                  Sports Ghuru • Match scorecard
                </div>
                <div className="sg-proto-sc-winner">{data.winner}</div>
                <div className="sg-proto-sc-result">{data.result}</div>
                <div className="sg-proto-sc-margin">{data.margin}</div>

                <div className="sg-proto-sc-mvp-strip">
                  <span className="sg-proto-sc-avatar">{data.initials}</span>
                  <span className="min-w-0">
                    <span className="block font-extrabold text-[15px] text-white leading-tight truncate">
                      MVP • {data.mvpName}
                    </span>
                    <span className="block text-[12px] font-bold text-[#ffe9a8] mt-0.5 truncate">
                      {data.mvpHeadline}
                    </span>
                  </span>
                  <span className="sg-proto-sc-mvp-pts">
                    {totalPts}
                    <small>MVP PTS</small>
                  </span>
                </div>

                {data.sections.map((sec, si) => (
                  <div key={si} className="sg-proto-sc-section">
                    <div className="sg-proto-sc-section-title">{sec.title}</div>
                    {sec.rows.map((r, ri) => (
                      <div key={ri} className="sg-proto-sc-row">
                        <span className="sg-proto-sc-name">{r[0]}</span>
                        <span className="sg-proto-sc-fig">{r[1]}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="sg-proto-finale-status" role="status" aria-live="polite">
                {statusText}
              </div>

              <div ref={cardActionsRef} className="sg-proto-finale-actions">
                <button
                  type="button"
                  disabled={busy}
                  className="sg-proto-act-btn sg-proto-act-download wide"
                  onClick={() => handleDownload(false)}
                >
                  <DownloadIcon /> {busy ? 'Preparing PNG…' : 'Download scorecard'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="sg-proto-act-btn sg-proto-act-outline"
                  onClick={handleShare}
                >
                  <ShareIcon /> Share
                </button>
                <button
                  type="button"
                  className="sg-proto-act-btn sg-proto-act-outline"
                  onClick={() => {
                    clearAll();
                    playWinPhase(data);
                  }}
                >
                  Replay
                </button>
                <button
                  type="button"
                  className="sg-proto-act-btn sg-proto-act-done wide"
                  onClick={onClose}
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  return embedded ? node : createPortal(node, document.body);
};

export default AfterMatchFinaleModal;
