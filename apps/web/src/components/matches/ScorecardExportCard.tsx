import React, { useState } from 'react';
import { Download, MessageCircle, Share2, Sparkles } from 'lucide-react';

interface ScorecardExportProps {
  match: any;
}

export const CricketWagonWheel: React.FC<{ shotZones?: Record<string, number> }> = ({ shotZones = {} }) => {
  const zones = [
    { key: 'Straight', label: 'Straight', x: 100, y: 24, lx: 100, ly: 13 },
    { key: 'Covers', label: 'Covers', x: 158, y: 54, lx: 168, ly: 48 },
    { key: 'Point', label: 'Point', x: 174, y: 102, lx: 178, ly: 94 },
    { key: 'Third Man', label: '3rd Man', x: 148, y: 160, lx: 156, ly: 174 },
    { key: 'Fine Leg', label: 'Fine Leg', x: 52, y: 160, lx: 44, ly: 174 },
    { key: 'Square Leg', label: 'Sq Leg', x: 26, y: 102, lx: 22, ly: 94 },
    { key: 'Mid-Wicket', label: 'Mid-Wkt', x: 42, y: 54, lx: 32, ly: 48 },
    { key: 'Long-On', label: 'Long-On', x: 74, y: 30, lx: 64, ly: 20 },
  ];

  const maxRuns = Math.max(1, ...zones.map((z) => Number(shotZones[z.key] || 0)));
  const totalZoneRuns = Object.values(shotZones || {}).reduce((s, v) => s + Number(v || 0), 0);
  const populated = zones
    .map((z) => ({ ...z, runs: Number(shotZones[z.key] || 0) }))
    .filter((z) => z.runs > 0)
    .sort((a, b) => b.runs - a.runs);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <h4 className="font-black text-white text-xs uppercase tracking-wider">Wagon Wheel (Shot Zones)</h4>
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-black">
          {totalZoneRuns} zone runs
        </span>
      </div>
      <div className="flex items-center justify-center">
        <svg viewBox="0 0 200 200" className="w-52 h-52">
          <circle cx="100" cy="100" r="88" fill="#064e3b" fillOpacity="0.5" stroke="#10b981" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx="100" cy="100" r="50" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeDasharray="4 4" />
          <rect x="95" y="84" width="10" height="32" rx="2" fill="#fde68a" fillOpacity="0.85" />
          {zones.map((z) => {
            const runs = Number(shotZones[z.key] || 0);
            const intensity = runs / maxRuns;
            return (
              <g key={z.key}>
                {runs > 0 && (
                  <line
                    x1="100"
                    y1="100"
                    x2={z.x}
                    y2={z.y}
                    stroke={intensity > 0.65 ? '#34d399' : '#60a5fa'}
                    strokeWidth={Math.max(2, intensity * 5.5)}
                    strokeLinecap="round"
                  />
                )}
                <circle cx={z.x} cy={z.y} r={runs > 0 ? 4.5 : 2.5} fill={runs > 0 ? '#fbbf24' : '#64748b'} />
                <text
                  x={z.lx}
                  y={z.ly}
                  textAnchor="middle"
                  fill={runs > 0 ? '#fef08a' : '#cbd5e1'}
                  fontSize="7.5"
                  fontWeight="bold"
                >
                  {z.label}{runs > 0 ? ` (${runs})` : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {populated.length > 0 ? (
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {populated.slice(0, 4).map((z) => (
            <div key={z.key} className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-300 font-bold">{z.label}</span>
              <span className="text-emerald-300 font-black">
                {z.runs} ({totalZoneRuns > 0 ? Math.round((z.runs / totalZoneRuns) * 100) : 0}%)
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-xs text-center text-slate-500">
          Shot vectors plot automatically when runs are logged with ground zones.
        </div>
      )}
    </div>
  );
};

export const ScorecardExportBar: React.FC<ScorecardExportProps> = ({ match }) => {
  const [downloading, setDownloading] = useState(false);

  const downloadScorecardPng = (mode: 'story' | 'card') => {
    setDownloading(true);
    try {
      const width = 1080;
      const height = mode === 'story' ? 1920 : 1080;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Stadium gradient background
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#022c22');
      grad.addColorStop(0.45, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle stadium ring
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 420, 0, Math.PI * 2);
      ctx.stroke();

      // Header Pill
      ctx.fillStyle = '#10b981';
      ctx.font = '900 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`SPORTS GHURU • ${String(match.sport || 'MATCH').toUpperCase()} LIVE SCORECARD`, width / 2, mode === 'story' ? 180 : 110);

      // Title
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 48px sans-serif';
      ctx.fillText(match.title || `${match.team1Name} vs ${match.team2Name}`, width / 2, mode === 'story' ? 270 : 185);

      // Venue
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 28px sans-serif';
      ctx.fillText(`${match.format || ''} • ${match.venue || ''}, ${match.city || ''}`, width / 2, mode === 'story' ? 325 : 235);

      // Team 1 Box
      const cardY = mode === 'story' ? 460 : 310;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
      ctx.lineWidth = 3;
      ctx.fillRect(90, cardY, width - 180, 210);
      ctx.strokeRect(90, cardY, width - 180, 210);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#34d399';
      ctx.font = '800 32px sans-serif';
      ctx.fillText(match.team1Name || 'Team 1', 140, cardY + 78);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px sans-serif';
      ctx.fillText(match.team1ScoreDisplay || '-', 140, cardY + 158);

      // Team 2 Box
      const card2Y = cardY + 250;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.fillRect(90, card2Y, width - 180, 210);
      ctx.strokeRect(90, card2Y, width - 180, 210);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 32px sans-serif';
      ctx.fillText(match.team2Name || 'Team 2', 140, card2Y + 78);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px sans-serif';
      ctx.fillText(match.team2ScoreDisplay || '-', 140, card2Y + 158);

      // Result / Summary
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 34px sans-serif';
      const summary = match.resultSummary || `${match.status} • Official Match Center`;
      ctx.fillText(summary.slice(0, 58), width / 2, card2Y + 300);

      // Footer
      ctx.fillStyle = '#64748b';
      ctx.font = '700 24px sans-serif';
      ctx.fillText('Verified on SportsGhuru • Share to WhatsApp Status', width / 2, height - 80);

      const link = document.createElement('a');
      link.download = `sportsghuru-${(match.team1Name || 'match').replace(/\s+/g, '-').toLowerCase()}-${mode}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const shareToWhatsApp = () => {
    const url = window.location.href;
    const text = [
      `🏆 *${match.title}* (${match.sport} • ${match.format})`,
      `🟢 ${match.team1Name}: *${match.team1ScoreDisplay}*`,
      `🟡 ${match.team2Name}: *${match.team2ScoreDisplay}*`,
      match.resultSummary ? `📢 ${match.resultSummary}` : `📍 ${match.venue}, ${match.city}`,
      `👉 Live Scorecard: ${url}`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={downloading}
        onClick={() => downloadScorecardPng('story')}
        className="sg-band-action px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black flex items-center gap-1.5"
      >
        <Download className="w-3.5 h-3.5" /> WhatsApp Status PNG
      </button>
      <button
        type="button"
        disabled={downloading}
        onClick={() => downloadScorecardPng('card')}
        className="sg-band-action px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
      >
        <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Download Scorecard
      </button>
      <button
        type="button"
        onClick={shareToWhatsApp}
        className="px-3 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black flex items-center gap-1.5"
      >
        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
      </button>
    </div>
  );
};
