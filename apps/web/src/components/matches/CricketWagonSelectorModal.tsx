import React, { useState } from 'react';
import { Target, X, Zap } from 'lucide-react';

export const CRICKET_FIELD_ZONES = [
  { key: 'Straight', label: 'Straight / V', x: 150, y: 34, lx: 150, ly: 20, pathD: 'M150,145 L118,32 A118,118 0 0,1 182,32 Z' },
  { key: 'Covers', label: 'Covers', x: 234, y: 74, lx: 245, ly: 66, pathD: 'M150,145 L182,32 A118,118 0 0,1 258,108 Z' },
  { key: 'Point', label: 'Point', x: 256, y: 148, lx: 274, ly: 150, pathD: 'M150,145 L258,108 A118,118 0 0,1 252,196 Z' },
  { key: 'Third Man', label: 'Third Man', x: 215, y: 232, lx: 226, ly: 252, pathD: 'M150,145 L252,196 A118,118 0 0,1 150,263 Z' },
  { key: 'Fine Leg', label: 'Fine Leg', x: 85, y: 232, lx: 74, ly: 252, pathD: 'M150,145 L150,263 A118,118 0 0,1 48,196 Z' },
  { key: 'Square Leg', label: 'Square Leg', x: 44, y: 148, lx: 26, ly: 150, pathD: 'M150,145 L48,196 A118,118 0 0,1 42,108 Z' },
  { key: 'Mid-Wicket', label: 'Mid-Wicket', x: 66, y: 74, lx: 52, ly: 66, pathD: 'M150,145 L42,108 A118,118 0 0,1 96,42 Z' },
  { key: 'Long-On', label: 'Long-On', x: 112, y: 40, lx: 102, ly: 28, pathD: 'M150,145 L96,42 A118,118 0 0,1 118,32 Z' },
];

interface Props {
  isOpen: boolean;
  runs?: number;
  mode?: 'RUNS' | 'CATCH_WICKET';
  wicketType?: string;
  fielder?: string;
  striker: string;
  bowler: string;
  onSelectZone: (zone: string | undefined) => void;
  onClose: () => void;
}

export const CricketWagonSelectorModal: React.FC<Props> = ({
  isOpen,
  runs = 0,
  mode = 'RUNS',
  wicketType = 'Caught',
  fielder = '',
  striker,
  bowler,
  onSelectZone,
  onClose,
}) => {
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [animatingZone, setAnimatingZone] = useState<(typeof CRICKET_FIELD_ZONES)[number] | null>(null);

  if (!isOpen) return null;

  const isCatchMode = mode === 'CATCH_WICKET';
  const triggerZone = (z: (typeof CRICKET_FIELD_ZONES)[number]) => {
    if (animatingZone) return;
    setAnimatingZone(z);
    setTimeout(() => {
      onSelectZone(z.key);
      setAnimatingZone(null);
    }, isCatchMode ? 650 : 520);
  };

  const ballColor = isCatchMode ? '#ef4444' : runs === 6 ? '#34d399' : runs === 4 ? '#60a5fa' : '#fbbf24';

  // Lofted arc curve control point for high-catch aerial flight
  const getLoftedPath = (tx: number, ty: number) => {
    const midX = (150 + tx) / 2;
    const midY = Math.min(145, ty) - 42;
    return `M 150 145 Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${tx} ${ty}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div
        className={`animate-modal-spring bg-slate-900 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden text-xs border ${
          isCatchMode ? 'border-red-500/50' : 'border-emerald-500/40'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            {isCatchMode ? (
              <>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <span>🧤</span>
                  Where Was <span className="text-rose-400">{striker}</span> Caught
                  <span className="px-2 py-0.5 rounded-lg bg-red-600 text-white text-xs font-black">
                    {wicketType.toUpperCase()}
                  </span>
                  ?
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tap fielding position to animate aerial catch zone ({fielder ? `c ${fielder} ` : ''}b {bowler})
                </p>
              </>
            ) : (
              <>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  Where Did <span className="text-emerald-300">{striker}</span> Hit This{' '}
                  <span
                    className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                      runs === 6
                        ? 'bg-emerald-500 text-slate-950'
                        : runs === 4
                        ? 'bg-blue-600 text-white'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {runs} {runs === 1 ? 'RUN' : 'RUNS'}
                  </span>
                  ?
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tap ground sector to record Wagon Wheel &amp; batter shot analytics (b {bowler})
                </p>
              </>
            )}
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Animated Cricket Ground */}
        <div className="p-4 flex flex-col items-center space-y-3">
          <div className="relative w-full max-w-[320px] aspect-square">
            <svg viewBox="0 0 300 300" className="w-full h-full drop-shadow-2xl select-none">
              <defs>
                <radialGradient id="sgTurfGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={isCatchMode ? '#3f1d28' : '#065f46'} />
                  <stop offset="65%" stopColor={isCatchMode ? '#1e293b' : '#064e3b'} />
                  <stop offset="100%" stopColor="#020617" />
                </radialGradient>
              </defs>

              {/* Outer Boundary Turf */}
              <circle
                cx="150"
                cy="145"
                r="126"
                fill="url(#sgTurfGrad)"
                stroke={isCatchMode ? '#ef4444' : '#10b981'}
                strokeOpacity="0.65"
                strokeWidth="2.5"
              />
              {/* Mowing Rings */}
              <circle
                cx="150"
                cy="145"
                r="95"
                fill="none"
                stroke={isCatchMode ? '#f87171' : '#34d399'}
                strokeOpacity="0.15"
                strokeWidth="14"
              />
              {/* 30-yard Inner Fielding Circle */}
              <circle cx="150" cy="145" r="68" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeDasharray="4 4" strokeWidth="1.3" />

              {/* Interactive Fielding Wedges */}
              {CRICKET_FIELD_ZONES.map((z) => {
                const isHov = hoveredZone === z.key || animatingZone?.key === z.key;
                return (
                  <g
                    key={z.key}
                    onMouseEnter={() => setHoveredZone(z.key)}
                    onMouseLeave={() => setHoveredZone(null)}
                    onClick={() => triggerZone(z)}
                    className="cursor-pointer"
                  >
                    <path
                      d={z.pathD}
                      fill={isHov ? ballColor : '#ffffff'}
                      fillOpacity={animatingZone?.key === z.key ? 0.34 : isHov ? 0.16 : 0.02}
                      stroke={isCatchMode ? '#ef4444' : '#10b981'}
                      strokeOpacity="0.22"
                      strokeWidth="1"
                    />
                    <circle
                      cx={z.x}
                      cy={z.y}
                      r={isHov ? 6 : 4}
                      fill={isHov ? ballColor : isCatchMode ? '#fb7185' : '#34d399'}
                      stroke="#020617"
                      strokeWidth="1.5"
                    />
                    <text
                      x={z.lx}
                      y={z.ly}
                      textAnchor="middle"
                      fill={isHov ? '#fef08a' : '#e2e8f0'}
                      fontSize="9"
                      fontWeight="900"
                    >
                      {z.label}
                    </text>
                  </g>
                );
              })}

              {/* Center Pitch Strip & Crease Stumps */}
              <rect x="142" y="122" width="16" height="46" rx="2.5" fill="#fde68a" fillOpacity="0.88" stroke="#b45309" strokeWidth="1" />
              <line x1="140" y1="130" x2="160" y2="130" stroke="#78350f" strokeWidth="1.2" />
              <line x1="140" y1="160" x2="160" y2="160" stroke="#78350f" strokeWidth="1.2" />
              <circle cx="150" cy="145" r="4" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />

              {/* Animated Shot / Aerial Catch Trajectory */}
              {animatingZone && (
                <g>
                  {isCatchMode ? (
                    <>
                      <path
                        d={getLoftedPath(animatingZone.x, animatingZone.y)}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="2.8"
                        strokeDasharray="6 4"
                      />
                      <circle cx={animatingZone.x} cy={animatingZone.y} r="15" fill="none" stroke="#ef4444" strokeWidth="3">
                        <animate attributeName="r" from="4" to="22" dur="0.58s" repeatCount="1" />
                        <animate attributeName="opacity" from="1" to="0" dur="0.58s" repeatCount="1" />
                      </circle>
                      <circle cx={animatingZone.x} cy={animatingZone.y} r="8" fill="#ef4444" fillOpacity="0.35">
                        <animate attributeName="opacity" values="0;0;1" dur="0.45s" fill="freeze" />
                      </circle>
                      <circle r="6" fill="#dc2626" stroke="#fef08a" strokeWidth="2">
                        <animateMotion dur="0.45s" fill="freeze" path={getLoftedPath(animatingZone.x, animatingZone.y)} />
                      </circle>
                    </>
                  ) : (
                    <>
                      <line
                        x1="150"
                        y1="145"
                        x2={animatingZone.x}
                        y2={animatingZone.y}
                        stroke={ballColor}
                        strokeWidth={runs >= 4 ? '4' : '2.8'}
                        strokeLinecap="round"
                        strokeDasharray="180"
                        strokeDashoffset="0"
                      >
                        <animate attributeName="stroke-dashoffset" from="180" to="0" dur="0.35s" fill="freeze" />
                      </line>
                      <circle cx={animatingZone.x} cy={animatingZone.y} r="14" fill="none" stroke={ballColor} strokeWidth="2.5">
                        <animate attributeName="r" from="4" to="18" dur="0.48s" repeatCount="1" />
                        <animate attributeName="opacity" from="1" to="0" dur="0.48s" repeatCount="1" />
                      </circle>
                      <circle r="5.5" fill="#ffffff" stroke={ballColor} strokeWidth="2">
                        <animateMotion
                          dur="0.35s"
                          fill="freeze"
                          path={`M 150 145 L ${animatingZone.x} ${animatingZone.y}`}
                        />
                      </circle>
                    </>
                  )}
                </g>
              )}
            </svg>

            {animatingZone && (
              <div className="animate-modal-spring absolute inset-x-0 bottom-2 flex justify-center pointer-events-none">
                <span
                  className={`px-3.5 py-1.5 rounded-full bg-slate-950/95 border font-black text-xs shadow-xl ${
                    isCatchMode ? 'border-red-400 text-rose-300' : 'border-emerald-400 text-emerald-300'
                  }`}
                >
                  {isCatchMode
                    ? `🧤 CAUGHT AT ${animatingZone.label.toUpperCase()}! OUT!`
                    : `+${runs} to ${animatingZone.label}!`}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5 w-full">
            {CRICKET_FIELD_ZONES.map((z) => (
              <button
                key={z.key}
                type="button"
                disabled={Boolean(animatingZone)}
                onClick={() => triggerZone(z)}
                className={`px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 font-bold text-xs transition ${
                  isCatchMode ? 'hover:bg-red-500/20 hover:border-red-400' : 'hover:bg-emerald-500/20 hover:border-emerald-400'
                }`}
              >
                {z.label}
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={Boolean(animatingZone)}
            onClick={() => onSelectZone(undefined)}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-black inline-flex items-center gap-1"
          >
            <Zap className="w-3.5 h-3.5" /> {isCatchMode ? 'Skip Zone & Record Wicket' : `Skip Zone & Save +${runs}`}
          </button>
        </div>
      </div>
    </div>
  );
};
