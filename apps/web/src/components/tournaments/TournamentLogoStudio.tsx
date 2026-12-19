import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getTournamentSportConfig } from '@sports-ghuru/shared';
import { Check, Crop, RefreshCw, Sparkles, Trash2, Upload, ZoomIn } from 'lucide-react';

export type LogoShape = 'shield' | 'circle' | 'trophy' | 'ball' | 'hexagon' | 'pennant';
export type LogoIconKind = 'sport' | 'trophy' | 'crown' | 'star' | 'flame' | 'shield';
export type LogoFontStyle = 'BLACK' | 'SERIF' | 'MONO';

export interface TournamentLogoConfig {
  shape: LogoShape;
  icon: LogoIconKind;
  primaryHex: string;
  secondaryHex: string;
  fontStyle: LogoFontStyle;
  initials: string;
  sport: string;
  locality: string;
  year: string;
}

const PALETTES: Array<[string, string, string]> = [
  ['#047857', '#A3E635', 'Sports Ghuru Emerald'],
  ['#064E3B', '#FBBF24', 'Championship Gold'],
  ['#1D4ED8', '#38BDF8', 'Marina Electric Blue'],
  ['#B91C1C', '#FDBA74', 'Super Striker Crimson'],
  ['#6D28D9', '#F472B6', 'Floodlight Violet'],
  ['#B45309', '#FDE68A', 'Heritage Temple Brass'],
  ['#0F766E', '#5EEAD4', 'Coastal Teal'],
  ['#334155', '#34D399', 'Graphite Mint'],
];

const SHAPES: LogoShape[] = ['shield', 'circle', 'trophy', 'ball', 'hexagon', 'pennant'];
const ICONS: LogoIconKind[] = ['sport', 'trophy', 'crown', 'star', 'flame', 'shield'];
const FONTS: LogoFontStyle[] = ['BLACK', 'SERIF', 'MONO'];

export function deriveInitials(title: string, sport: string): string {
  const words = String(title || '')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  if (words.length === 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 3).toUpperCase();
  }
  return String(sport || 'SG').slice(0, 2).toUpperCase();
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateSixTournamentLogos(params: {
  title: string;
  sport: string;
  locality?: string;
  startDate?: string;
  seed?: number;
}): TournamentLogoConfig[] {
  const initials = deriveInitials(params.title, params.sport);
  const year =
    params.startDate && /^\d{4}/.test(params.startDate)
      ? params.startDate.slice(0, 4)
      : String(new Date().getFullYear());
  const locality = (params.locality || 'Chennai').trim().slice(0, 14).toUpperCase();
  const baseHash = hashSeed(`${params.title}|${params.sport}|${locality}|${year}|${params.seed || 0}`);

  return SHAPES.map((shape, idx) => {
    const pal = PALETTES[(baseHash + idx * 3) % PALETTES.length];
    return {
      shape,
      icon: ICONS[(baseHash + idx) % ICONS.length],
      primaryHex: pal[0],
      secondaryHex: pal[1],
      fontStyle: FONTS[(baseHash + idx) % FONTS.length],
      initials,
      sport: params.sport || 'Cricket',
      locality,
      year,
    };
  });
}

function renderMotifPath(icon: LogoIconKind, sport: string, color: string) {
  if (icon === 'trophy') {
    return (
      <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M52 38h24v12c0 8-5 14-12 14s-12-6-12-14V38Z" fill={color} fillOpacity="0.18" />
        <path d="M52 41h-6c0 7 3 10 6 10M76 41h6c0 7-3 10-6 10M64 64v8M56 72h16" />
      </g>
    );
  }
  if (icon === 'crown') {
    return (
      <path
        d="M46 60L50 42L59 51L64 38L69 51L78 42L82 60Z"
        fill={color}
        fillOpacity="0.28"
        stroke={color}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    );
  }
  if (icon === 'star') {
    return (
      <polygon
        points="64,35 69,48 82,48 72,56 76,68 64,60 52,68 56,56 46,48 59,48"
        fill={color}
        fillOpacity="0.25"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    );
  }
  if (icon === 'flame') {
    return (
      <path
        d="M64 35c5 7 12 12 12 20a12 12 0 1 1-24 0c0-6 4-10 7-14 0 4 2 6 5 6-2-4-1-8 0-12Z"
        fill={color}
        fillOpacity="0.28"
        stroke={color}
        strokeWidth="2.2"
      />
    );
  }
  if (icon === 'shield') {
    return (
      <path
        d="M64 36l14 6v11c0 9-6 15-14 18-8-3-14-9-14-18V42Z"
        fill={color}
        fillOpacity="0.2"
        stroke={color}
        strokeWidth="2.2"
      />
    );
  }

  // Sport-specific ball/equipment emblem
  const s = String(sport || 'cricket').toLowerCase();
  if (s === 'cricket') {
    return (
      <g stroke={color} strokeWidth="2.3" strokeLinecap="round" fill="none">
        <path d="M55 38v28M64 36v30M73 38v28M52 38h24" />
        <circle cx="76" cy="59" r="5" fill={color} fillOpacity="0.3" />
      </g>
    );
  }
  if (s === 'badminton') {
    return (
      <g stroke={color} strokeWidth="2.1" fill="none">
        <path d="M53 38l11 22 11-22Z" fill={color} fillOpacity="0.2" />
        <circle cx="64" cy="63" r="4.5" fill={color} />
      </g>
    );
  }
  if (s === 'football' || s === 'volleyball' || s === 'basketball') {
    return (
      <g stroke={color} strokeWidth="2.1" fill="none">
        <circle cx="64" cy="52" r="14" fill={color} fillOpacity="0.16" />
        <path d="M50 52h28M64 38v28M54 42c6 4 6 16 0 20M74 42c-6 4-6 16 0 20" />
      </g>
    );
  }
  // Kabaddi / multi-sport dynamic chevron
  return (
    <g stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M48 56l16-16 16 16M54 64l10-10 10 10" />
    </g>
  );
}

export const TournamentLogoSvg: React.FC<{
  config: Partial<TournamentLogoConfig> | null | undefined;
  size?: number;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}> = ({ config, size = 80, className = '', svgRef }) => {
  const safeConfig: TournamentLogoConfig = {
    shape: config?.shape || 'shield',
    icon: config?.icon || 'sport',
    primaryHex: config?.primaryHex || '#047857',
    secondaryHex: config?.secondaryHex || '#A3E635',
    fontStyle: config?.fontStyle || 'BLACK',
    initials: String(config?.initials || 'SG'),
    sport: String(config?.sport || 'Cricket'),
    locality: String(config?.locality || config?.sport || 'CHENNAI'),
    year: String(config?.year || new Date().getFullYear()),
  };

  const fontFamily =
    safeConfig.fontStyle === 'SERIF'
      ? 'Georgia, Times, serif'
      : safeConfig.fontStyle === 'MONO'
      ? 'ui-monospace, SFMono-Regular, monospace'
      : 'Inter, system-ui, sans-serif';

  const outerShape = () => {
    switch (safeConfig.shape) {
      case 'circle':
        return (
          <>
            <circle cx="64" cy="64" r="56" fill={safeConfig.primaryHex} stroke={safeConfig.secondaryHex} strokeWidth="4" />
            <circle cx="64" cy="64" r="48" fill="none" stroke={safeConfig.secondaryHex} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 3" />
          </>
        );
      case 'hexagon':
        return (
          <>
            <polygon
              points="64,6 114,35 114,93 64,122 14,93 14,35"
              fill={safeConfig.primaryHex}
              stroke={safeConfig.secondaryHex}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <polygon
              points="64,14 106,39 106,89 64,114 22,89 22,39"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.25"
              strokeWidth="1.5"
            />
          </>
        );
      case 'pennant':
        return (
          <>
            <path
              d="M18 14h92v68L64 118 18 82Z"
              fill={safeConfig.primaryHex}
              stroke={safeConfig.secondaryHex}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M26 22h76v56L64 108 26 78Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" />
          </>
        );
      case 'trophy':
        return (
          <>
            <rect x="12" y="12" width="104" height="104" rx="26" fill={safeConfig.primaryHex} stroke={safeConfig.secondaryHex} strokeWidth="4" />
            <circle cx="64" cy="64" r="44" fill="#000000" fillOpacity="0.16" />
          </>
        );
      case 'ball':
        return (
          <>
            <circle cx="64" cy="64" r="56" fill={safeConfig.primaryHex} stroke={safeConfig.secondaryHex} strokeWidth="4" />
            <path d="M12 64h104" stroke={safeConfig.secondaryHex} strokeOpacity="0.25" strokeWidth="10" />
          </>
        );
      case 'shield':
      default:
        return (
          <>
            <path
              d="M64 8L112 24V64C112 94 88 112 64 120C40 112 16 94 16 64V24Z"
              fill={safeConfig.primaryHex}
              stroke={safeConfig.secondaryHex}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M64 16L104 30V63C104 88 84 104 64 111C44 104 24 88 24 63V30Z"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.24"
              strokeWidth="1.5"
            />
          </>
        );
    }
  };

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`${safeConfig.initials} ${safeConfig.sport} Tournament Logo`}
    >
      {outerShape()}
      <text
        x="64"
        y="30"
        textAnchor="middle"
        fill={safeConfig.secondaryHex}
        fontSize="8.5"
        fontWeight="800"
        fontFamily={fontFamily}
        letterSpacing="1.2"
      >
        {safeConfig.locality.slice(0, 11)}
      </text>
      {renderMotifPath(safeConfig.icon, safeConfig.sport, '#FFFFFF')}
      <text
        x="64"
        y="94"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="21"
        fontWeight="900"
        fontFamily={fontFamily}
        letterSpacing="1"
      >
        {safeConfig.initials.slice(0, 4)}
      </text>
      <text
        x="64"
        y="107"
        textAnchor="middle"
        fill={safeConfig.secondaryHex}
        fontSize="9"
        fontWeight="800"
        fontFamily={fontFamily}
        letterSpacing="1"
      >
        {safeConfig.year}
      </text>
    </svg>
  );
};

export const TournamentLogoBadge: React.FC<{
  logoUrl?: string | null;
  logoConfig?: Partial<TournamentLogoConfig> | null;
  title: string;
  sport?: string;
  size?: number;
}> = ({ logoUrl, logoConfig, title, sport = 'Cricket', size = 56 }) => {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`${title} logo`}
        style={{ width: size, height: size }}
        className="rounded-2xl object-cover border border-emerald-500/30 shrink-0 bg-white dark:bg-slate-900"
      />
    );
  }
  const baseConfig = generateSixTournamentLogos({
    title,
    sport,
    locality: 'Chennai',
  })[0];
  const fallbackConfig: TournamentLogoConfig = logoConfig
    ? {
        ...baseConfig,
        ...logoConfig,
        initials: logoConfig.initials || baseConfig.initials,
        sport: logoConfig.sport || baseConfig.sport,
        locality: logoConfig.locality || baseConfig.locality,
        year: logoConfig.year || baseConfig.year,
        primaryHex: logoConfig.primaryHex || baseConfig.primaryHex,
        secondaryHex: logoConfig.secondaryHex || baseConfig.secondaryHex,
      }
    : baseConfig;
  return <TournamentLogoSvg config={fallbackConfig} size={size} className="shrink-0" />;
};

export async function renderLogoSvgToPngDataUrl(svgEl: SVGSVGElement): Promise<string> {
  const xml = new XMLSerializer().serializeToString(svgEl);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    img.width = 256;
    img.height = 256;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (e) => reject(e);
      img.src = blobUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, 256, 256);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export const SquareLogoUploadCropper: React.FC<{
  value?: string | null;
  onChange: (dataUrl: string | null) => void;
}> = ({ value, onChange }) => {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cropError, setCropError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setCropError('Please choose an image smaller than 4 MB.');
      return;
    }
    setCropError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      };
      img.onerror = () => setCropError('Could not read this image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!sourceImg || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 256;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    const minDim = Math.min(sourceImg.naturalWidth, sourceImg.naturalHeight);
    const drawScale = (size / minDim) * zoom;
    const drawW = sourceImg.naturalWidth * drawScale;
    const drawH = sourceImg.naturalHeight * drawScale;
    const cx = (size - drawW) / 2 + (offsetX / 100) * (drawW * 0.4);
    const cy = (size - drawH) / 2 + (offsetY / 100) * (drawH * 0.4);
    ctx.drawImage(sourceImg, cx, cy, drawW, drawH);
  }, [sourceImg, zoom, offsetX, offsetY]);

  const applyCropped = () => {
    if (!previewCanvasRef.current) return;
    const dataUrl = previewCanvasRef.current.toDataURL('image/png');
    onChange(dataUrl);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="touch-target inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold cursor-pointer shadow-sm">
          <Upload className="w-4 h-4" />
          Upload Logo Image (Square Crop)
          <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => {
              setSourceImg(null);
              onChange(null);
            }}
            className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/40 text-rose-500 text-xs font-bold"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove Logo
          </button>
        )}
      </div>

      {cropError && <p className="text-xs font-semibold text-rose-500">{cropError}</p>}

      {sourceImg && (
        <div className="rounded-2xl border p-4 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--ink)' }}>
            <Crop className="w-4 h-4 text-[#047857]" /> Square Crop Preview (1:1)
          </div>
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <canvas
              ref={previewCanvasRef}
              className="w-36 h-36 rounded-2xl border-2 border-[#047857] bg-slate-900 shrink-0"
            />
            <div className="w-full space-y-2.5 text-xs">
              <label className="block">
                <span className="flex items-center gap-1 font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  <ZoomIn className="w-3.5 h-3.5" /> Zoom ({zoom.toFixed(1)}x)
                </span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#047857]"
                />
              </label>
              <label className="block">
                <span className="font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>
                  Horizontal Pan ({offsetX}%)
                </span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  className="w-full accent-[#047857]"
                />
              </label>
              <label className="block">
                <span className="font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>
                  Vertical Pan ({offsetY}%)
                </span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  className="w-full accent-[#047857]"
                />
              </label>
              <button
                type="button"
                onClick={applyCropped}
                className="touch-target w-full sm:w-auto px-4 py-2 rounded-xl bg-[#047857] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Apply Cropped Square Logo
              </button>
            </div>
          </div>
        </div>
      )}

      {value && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl p-4 border border-[#DCE7E0] bg-[#F3F6F4] flex flex-col items-center gap-2">
            <img src={value} alt="Logo preview on light background" className="w-20 h-20 rounded-2xl object-cover border border-[#DCE7E0]" />
            <span className="text-[11px] font-bold text-[#0B1F17]">Light Background</span>
          </div>
          <div className="rounded-2xl p-4 border border-slate-700 bg-[#060B19] flex flex-col items-center gap-2">
            <img src={value} alt="Logo preview on dark background" className="w-20 h-20 rounded-2xl object-cover border border-slate-700" />
            <span className="text-[11px] font-bold text-white">Dark Background</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const TournamentLogoGeneratorStudio: React.FC<{
  title: string;
  sport: string;
  locality: string;
  startDate: string;
  selectedConfig: TournamentLogoConfig | null;
  onApplyLogo: (logoUrl: string, config: TournamentLogoConfig) => void;
}> = ({ title, sport, locality, startDate, selectedConfig, onApplyLogo }) => {
  const [seed, setSeed] = useState(0);
  const [applying, setApplying] = useState(false);
  const activeSvgRef = useRef<SVGSVGElement | null>(null);

  const suggestions = useMemo(
    () => generateSixTournamentLogos({ title, sport, locality, startDate, seed }),
    [title, sport, locality, startDate, seed]
  );

  const [draftConfig, setDraftConfig] = useState<TournamentLogoConfig>(
    () => selectedConfig || suggestions[0]
  );

  useEffect(() => {
    if (!selectedConfig) {
      setDraftConfig(suggestions[0]);
    }
  }, [suggestions, selectedConfig]);

  const handleUseLogo = async () => {
    setApplying(true);
    try {
      let dataUrl = '';
      if (activeSvgRef.current) {
        dataUrl = await renderLogoSvgToPngDataUrl(activeSvgRef.current);
      }
      onApplyLogo(dataUrl, draftConfig);
    } finally {
      setApplying(false);
    }
  };

  const sportCfg = getTournamentSportConfig(sport);

  return (
    <div className="space-y-4 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
            <Sparkles className="w-4 h-4 text-[#047857]" /> 6 Auto-Generated SVG Logo Suggestions
          </h4>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Deterministic {sportCfg.sport} emblems built from "{title || 'Tournament'}", {draftConfig.initials}, {draftConfig.locality || 'Chennai'} &amp; {draftConfig.year}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const nextSeed = seed + 1;
            setSeed(nextSeed);
            const nextList = generateSixTournamentLogos({ title, sport, locality, startDate, seed: nextSeed });
            setDraftConfig(nextList[0]);
          }}
          className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Regenerate
        </button>
      </div>

      {/* 6 Suggestions Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
        {suggestions.map((sug, idx) => {
          const isPicked =
            draftConfig.shape === sug.shape &&
            draftConfig.primaryHex === sug.primaryHex &&
            draftConfig.icon === sug.icon;
          return (
            <button
              key={`${sug.shape}-${idx}`}
              type="button"
              onClick={() => setDraftConfig(sug)}
              aria-label={`Select ${sug.shape} logo suggestion`}
              className={`p-2 rounded-2xl border-2 flex flex-col items-center gap-1 transition-all ${
                isPicked ? 'border-[#047857] bg-[#047857]/10 scale-[1.02]' : 'border-transparent bg-slate-500/5 hover:border-slate-500/30'
              }`}
            >
              <TournamentLogoSvg config={sug} size={64} />
              <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                {sug.shape}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Customiser + Preview */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="md:col-span-4 flex flex-col items-center justify-center gap-3">
          <div className="grid grid-cols-2 gap-2 w-full">
            <div className="rounded-xl p-3 bg-[#F3F6F4] border border-[#DCE7E0] flex flex-col items-center">
              <TournamentLogoSvg config={draftConfig} size={84} svgRef={activeSvgRef} />
              <span className="text-[10px] font-bold text-[#0B1F17] mt-1">Light</span>
            </div>
            <div className="rounded-xl p-3 bg-[#060B19] border border-slate-700 flex flex-col items-center">
              <TournamentLogoSvg config={draftConfig} size={84} />
              <span className="text-[10px] font-bold text-white mt-1">Dark</span>
            </div>
          </div>
          <button
            type="button"
            disabled={applying}
            onClick={handleUseLogo}
            className="touch-target w-full px-4 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow"
          >
            <Check className="w-4 h-4" /> {applying ? 'Saving Logo...' : 'Use this logo'}
          </button>
        </div>

        <div className="md:col-span-8 space-y-3 text-xs min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="block font-bold mb-1" style={{ color: 'var(--ink)' }}>Initials Text</label>
              <input
                type="text"
                maxLength={4}
                value={draftConfig.initials}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, initials: e.target.value.toUpperCase() }))
                }
                className="w-full min-h-[42px] rounded-xl border px-3 py-1.5 text-sm font-bold bg-transparent"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            </div>
            <div className="min-w-0">
              <label className="block font-bold mb-1" style={{ color: 'var(--ink)' }}>Font Style</label>
              <div className="flex flex-wrap gap-1.5">
                {FONTS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDraftConfig((prev) => ({ ...prev, fontStyle: f }))}
                    className={`min-h-[42px] px-3 rounded-xl border text-[11px] font-black tracking-tight whitespace-nowrap ${
                      draftConfig.fontStyle === f
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'border-slate-500/30'
                    }`}
                    style={draftConfig.fontStyle === f ? undefined : { color: 'var(--ink)' }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="block font-bold mb-1" style={{ color: 'var(--ink)' }}>Shape</label>
              <select
                value={draftConfig.shape}
                onChange={(e) => setDraftConfig((prev) => ({ ...prev, shape: e.target.value as LogoShape }))}
                className="w-full min-h-[42px] rounded-xl border px-2.5 text-xs font-semibold bg-transparent"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                {SHAPES.map((s) => (
                  <option key={s} value={s} className="text-slate-900">{s.toUpperCase()}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="block font-bold mb-1" style={{ color: 'var(--ink)' }}>Icon Motif</label>
              <select
                value={draftConfig.icon}
                onChange={(e) => setDraftConfig((prev) => ({ ...prev, icon: e.target.value as LogoIconKind }))}
                className="w-full min-h-[42px] rounded-xl border px-2.5 text-xs font-semibold bg-transparent"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                {ICONS.map((ic) => (
                  <option key={ic} value={ic} className="text-slate-900">{ic.toUpperCase()}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 min-h-[44px]" style={{ borderColor: 'var(--border)' }}>
              <span className="font-bold whitespace-nowrap" style={{ color: 'var(--ink)' }}>Primary Colour</span>
              <input
                type="color"
                value={draftConfig.primaryHex}
                onChange={(e) => setDraftConfig((prev) => ({ ...prev, primaryHex: e.target.value }))}
                className="w-10 h-8 shrink-0 rounded cursor-pointer border-0 bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 min-h-[44px]" style={{ borderColor: 'var(--border)' }}>
              <span className="font-bold whitespace-nowrap" style={{ color: 'var(--ink)' }}>Secondary Colour</span>
              <input
                type="color"
                value={draftConfig.secondaryHex}
                onChange={(e) => setDraftConfig((prev) => ({ ...prev, secondaryHex: e.target.value }))}
                className="w-10 h-8 shrink-0 rounded cursor-pointer border-0 bg-transparent"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
