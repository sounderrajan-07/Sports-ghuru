import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, Languages, LayoutGrid, MessageCircle, Share2, Sparkles, X } from 'lucide-react';
import { scanPosterTextForPrivateData, type MvpPlayerResult } from '@sports-ghuru/shared';
import { BottomSheet } from '../ui/BottomSheet.js';
import {
  renderScorecardCanvas,
  type PosterFormatSize,
  type PosterTemplateType,
} from '../../lib/scorecardEngine.js';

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

export const ScorecardExportBar: React.FC<ScorecardExportProps & { compact?: boolean }> = ({ match, compact = false }) => {
  const [downloading, setDownloading] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [template, setTemplate] = useState<PosterTemplateType>(() =>
    String(match?.status || '').toUpperCase() === 'LIVE' ? 'LIVE' : 'RESULT'
  );
  const [size, setSize] = useState<PosterFormatSize>('1080x1350');
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [autoPosterNotice, setAutoPosterNotice] = useState<string | null>(null);
  const [headlineDraft, setHeadlineDraft] = useState<string>('');
  const [themeMode, setThemeMode] = useState<'navy' | 'team'>('navy');
  const [genMs, setGenMs] = useState<number | null>(null);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  // Auto-generate notice on half-time / full-time / result
  useEffect(() => {
    const st = String(match?.status || '').toUpperCase();
    if (st === 'COMPLETED' || st === 'VERIFIED' || st === 'PAUSED' || st === 'INNINGS_BREAK') {
      setAutoPosterNotice(st === 'PAUSED' || st === 'INNINGS_BREAK' ? 'Half-time poster ready' : 'Full-time / Result poster ready');
    } else {
      setAutoPosterNotice(null);
    }
  }, [match?.status]);

  useEffect(() => {
    if (!studioOpen) return;
    const scan = scanPosterTextForPrivateData([headlineDraft, match?.title, match?.resultSummary]);
    if (!scan.clean) {
      setPrivacyError(scan.reasons[0]);
      setPreviewUrl('');
      return;
    }
    setPrivacyError(null);
    let active = true;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    renderScorecardCanvas(match, {
      size,
      template,
      language,
      primaryColor: themeMode === 'team' ? (match?.team1Color || '#10b981') : '#060b19',
      secondaryColor: themeMode === 'team' ? (match?.team2Color || '#a3e635') : '#10b981',
      sponsorName: headlineDraft.trim() || (isOffline ? `Data as of ${new Date().toLocaleTimeString()}` : undefined),
      matchUrl: typeof window !== 'undefined' ? window.location.href : undefined,
    }).then((canvas) => {
      if (active) {
        const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        setGenMs(Math.round(t1 - t0));
        setPreviewUrl(canvas.toDataURL('image/png'));
      }
    });
    return () => { active = false; };
  }, [studioOpen, size, template, language, themeMode, headlineDraft, match, isOffline]);

  const downloadScorecardPng = async (
    targetSize: PosterFormatSize,
    suffix: string,
    targetTemplate: PosterTemplateType = template,
    targetLang: 'en' | 'ta' = language
  ) => {
    const scan = scanPosterTextForPrivateData([headlineDraft, match?.title, match?.resultSummary]);
    if (!scan.clean) {
      setPrivacyError(scan.reasons[0]);
      return;
    }
    setPrivacyError(null);
    setDownloading(true);
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const canvas = await renderScorecardCanvas(match, {
        size: targetSize,
        template: targetTemplate,
        language: targetLang,
        primaryColor: themeMode === 'team' ? (match?.team1Color || '#10b981') : '#060b19',
        secondaryColor: themeMode === 'team' ? (match?.team2Color || '#a3e635') : '#10b981',
        sponsorName: headlineDraft.trim() || (isOffline ? `Data as of ${new Date().toLocaleTimeString()}` : undefined),
        matchUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      });
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setGenMs(Math.round(t1 - t0));
      const link = document.createElement('a');
      link.download = `sportsghuru-${(match.team1Name || 'match').replace(/\s+/g, '-').toLowerCase()}-${suffix}-${targetLang}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const downloadScorecardPdf = async () => {
    setDownloading(true);
    try {
      const canvas = await renderScorecardCanvas(match, {
        size: '1080x1350',
        template,
        language,
        matchUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const win = window.open('', '_blank', 'width=900,height=1100');
      if (win) {
        win.document.write(`<!doctype html><html><head><title>${match.team1Name} vs ${match.team2Name} Scorecard</title><style>body{margin:0;background:#060b19;display:flex;justify-content:center;align-items:center;min-height:100vh}img{max-width:100%;height:auto}@media print{body{background:#fff}}</style></head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`);
        win.document.close();
      }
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

  const shareNativeOrInstagram = async () => {
    const url = window.location.href;
    try {
      const canvas = await renderScorecardCanvas(match, { size: '1080x1080', template, language, matchUrl: url });
      const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (blob && navigator.share) {
        const file = new File([blob], 'sportsghuru-poster.png', { type: 'image/png' });
        await navigator.share({ title: match.title, text: `${match.team1Name} vs ${match.team2Name}`, files: [file] });
        return;
      }
    } catch {
      // fallback to download 1080x1080 for Instagram
    }
    await downloadScorecardPng('1080x1080', 'instagram');
  };

  const copyMatchLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {}
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="sg-press-spring inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" /> Share
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {autoPosterNotice && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
              ✓ {autoPosterNotice}
            </span>
          )}
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="sg-band-action px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 text-xs font-black flex items-center gap-1.5"
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Poster Studio
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => downloadScorecardPng('1080x1920', 'story')}
            className="sg-band-action px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> WhatsApp Status PNG
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => downloadScorecardPng('1080x1350', 'poster')}
            className="sg-band-action px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Download Scorecard
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={downloadScorecardPdf}
            className="sg-band-action px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" /> PDF
          </button>
          <button
            type="button"
            onClick={shareToWhatsApp}
            className="px-3 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
          </button>
          <button
            type="button"
            onClick={shareNativeOrInstagram}
            className="px-3 py-2 rounded-xl bg-pink-600/25 hover:bg-pink-600/35 border border-pink-500/40 text-pink-200 text-xs font-black flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" /> Instagram / Share
          </button>
        </div>
      )}

      <BottomSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Share match scorecard"
        subtitle={`${match.team1Name} vs ${match.team2Name}`}
      >
        <div className="grid grid-cols-1 gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              shareToWhatsApp();
            }}
            className="min-h-[46px] px-4 rounded-xl bg-green-600 hover:bg-green-500 text-white font-black flex items-center gap-2.5"
          >
            <MessageCircle className="w-4 h-4" /> Share on WhatsApp
          </button>
          <button
            type="button"
            onClick={copyMatchLink}
            className="min-h-[46px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center gap-2.5 border border-slate-700"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-300" />}
            {copiedLink ? 'Link copied!' : 'Copy match link'}
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => {
              setSheetOpen(false);
              downloadScorecardPng('1080x1920', 'story');
            }}
            className="min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-300 font-bold flex items-center gap-2.5 border border-slate-700"
          >
            <Download className="w-4 h-4" /> WhatsApp Status PNG (1080×1920)
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => {
              setSheetOpen(false);
              downloadScorecardPng('1080x1350', 'poster');
            }}
            className="min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold flex items-center gap-2.5 border border-slate-700"
          >
            <Sparkles className="w-4 h-4" /> Download Scorecard Image
          </button>
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              setStudioOpen(true);
            }}
            className="min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-blue-300 font-bold flex items-center gap-2.5 border border-slate-700"
          >
            <LayoutGrid className="w-4 h-4" /> Poster Studio (EN / தமிழ்)
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => {
              setSheetOpen(false);
              downloadScorecardPdf();
            }}
            className="min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold flex items-center gap-2.5 border border-slate-700"
          >
            <FileText className="w-4 h-4" /> Save / Print PDF Scorecard
          </button>
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              shareNativeOrInstagram();
            }}
            className="min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-pink-300 font-bold flex items-center gap-2.5 border border-slate-700"
          >
            <Share2 className="w-4 h-4" /> Instagram / More share options
          </button>
        </div>
      </BottomSheet>

      {studioOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Match Poster &amp; Scorecard Studio</h3>
              <button type="button" onClick={() => setStudioOpen(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Template</label>
                  <select
                    value={template}
                    onChange={(e) => setTemplate(e.target.value as PosterTemplateType)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="LIVE">Live Match</option>
                    <option value="RESULT">Match Result</option>
                    <option value="MVP">MVP / Player of the Match</option>
                    <option value="TOP_PERFORMERS">Top Performers</option>
                    <option value="FIXTURE">Fixture Announcement</option>
                    <option value="CHAMPION">Tournament Champion</option>
                    <option value="POINTS_TABLE">Points Table</option>
                    <option value="CAP_LEADERS">Cap Leaders</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Format Size</label>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value as PosterFormatSize)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="1080x1350">Portrait Poster (1080×1350)</option>
                    <option value="1080x1920">WhatsApp Status / Story (1080×1920)</option>
                    <option value="1080x1080">Instagram Square (1080×1080)</option>
                    <option value="1200x630">Landscape Share (1200×630)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1 flex items-center gap-1">
                    <Languages className="w-3.5 h-3.5" /> Language
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['en', 'ta'] as const).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLanguage(l)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold border ${
                          language === l ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {l === 'en' ? 'English' : 'தமிழ் (Tamil)'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Custom headline (optional — no phone/email)</label>
                  <input
                    type="text"
                    value={headlineDraft}
                    onChange={(e) => setHeadlineDraft(e.target.value)}
                    placeholder="e.g. Champions of Chepauk!"
                    maxLength={60}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['navy', 'team'] as const).map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => setThemeMode(tm)}
                      className={`min-h-[38px] rounded-xl text-xs font-bold border ${
                        themeMode === tm ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      {tm === 'navy' ? 'Sports Ghuru Navy' : 'Team Colours'}
                    </button>
                  ))}
                </div>
                {privacyError && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 font-bold">
                    {privacyError}
                  </div>
                )}
                {genMs !== null && (
                  <div className="text-[11px] text-emerald-300 font-semibold">
                    Generated in {genMs} ms {isOffline ? '· Offline cached data' : ''}
                  </div>
                )}
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => downloadScorecardPng(size, template.toLowerCase(), template, language)}
                    className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Download {size} PNG
                  </button>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={downloadScorecardPdf}
                    className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4" /> Print / Save PDF Scorecard
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-2xl p-3 flex items-center justify-center min-h-[320px]">
                {previewUrl ? (
                  <img src={previewUrl} alt="Poster Preview" className="max-h-[65vh] w-auto rounded-xl object-contain" />
                ) : (
                  <span className="text-xs text-slate-400">Rendering preview...</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Personal Player Card ("My Performance") — Pillar B showcase card.
 * 2-tap WhatsApp share directly from MVP Race / Result.
 */
export const PersonalPlayerCardSheet: React.FC<{
  player: MvpPlayerResult | null;
  match: any;
  onClose: () => void;
}> = ({ player, match, onClose }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [headline, setHeadline] = useState('');

  if (!player || !match) return null;

  const privacy = scanPosterTextForPrivateData([headline, player.playerName]);
  const shareText =
    lang === 'ta'
      ? `🏆 ${player.playerName} — ${player.teamName}\n${headline ? headline + '\n' : ''}${player.shortSummary}\nMatch: ${match.team1Name} vs ${match.team2Name} (${match.resultSummary || match.team1ScoreDisplay})\nSports Ghuru`
      : `🏆 ${player.playerName} — ${player.teamName}\n${headline ? headline + '\n' : ''}${player.shortSummary} (Rank #${player.rank} MVP)\n${match.team1Name} vs ${match.team2Name} · ${match.resultSummary || ''}\nSports Ghuru`;

  return (
    <BottomSheet
      isOpen={Boolean(player)}
      onClose={onClose}
      title={lang === 'ta' ? 'என் செயல்திறன் அட்டை' : 'My Performance Card'}
      subtitle="Zero private phone numbers shown"
    >
      <div className="space-y-3 text-xs pb-2">
        <div className="flex justify-end">
          <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
            {(['en', 'ta'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                  lang === l ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                {l === 'en' ? 'EN' : 'தமிழ்'}
              </button>
            ))}
          </div>
        </div>

        {/* Showcase card preview */}
        <div className="rounded-3xl bg-gradient-to-br from-[#060b19] via-[#0f172a] to-emerald-950 border-2 border-emerald-500/50 p-5 text-center space-y-2.5 shadow-2xl">
          <div className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
            Sports Ghuru · Rank #{player.rank} MVP
          </div>
          <div className="text-2xl font-black text-white">{player.playerName}</div>
          <div className="text-xs font-bold text-amber-300">{player.teamName}</div>
          {headline.trim() && privacy.clean && (
            <div className="text-xs italic text-slate-200">&ldquo;{headline.trim()}&rdquo;</div>
          )}
          <div className="text-4xl font-black text-emerald-300 tabular-nums pt-1">
            {player.totalPoints} <span className="text-sm font-bold text-slate-300">MVP pts</span>
          </div>
          <div className="text-xs font-bold text-slate-200">{player.shortSummary}</div>
          <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400">
            {match.team1Name} vs {match.team2Name}
            {match.resultSummary ? ` · ${match.resultSummary}` : ''}
          </div>
        </div>

        <input
          type="text"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Add your proud headline (optional)…"
          maxLength={60}
          className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
        />

        {!privacy.clean && (
          <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold">
            {privacy.reasons[0]}
          </div>
        )}

        <a
          href={privacy.clean ? `https://wa.me/?text=${encodeURIComponent(shareText)}` : '#'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => { if (!privacy.clean) e.preventDefault(); }}
          className="w-full min-h-[48px] rounded-xl bg-green-600 hover:bg-green-500 text-white font-black text-sm flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          {lang === 'ta' ? 'WhatsApp-la share pannu' : 'Share to WhatsApp'}
        </a>
      </div>
    </BottomSheet>
  );
};
