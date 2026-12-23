import React, { useState } from 'react';
import { CheckCircle2, Download, Palette, Sparkles, X } from 'lucide-react';
import { api } from '../../lib/api.js';

interface AiLogoStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: 'TOURNAMENT' | 'TEAM' | 'ATHLETE' | 'ACADEMY';
  targetId: string;
  initialName: string;
  initialSport?: string;
  initialLocality?: string;
  onApplied?: (svgDataUrl: string) => void;
}

export const AiLogoStudioModal: React.FC<AiLogoStudioModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  initialName,
  initialSport = 'Cricket',
  initialLocality = 'Chennai',
  onApplied,
}) => {
  const [nameEn, setNameEn] = useState(initialName);
  const [nameTa, setNameTa] = useState('');
  const [sport, setSport] = useState(initialSport);
  const [locality, setLocality] = useState(initialLocality);
  const [primaryColor, setPrimaryColor] = useState('#064E3B');
  const [secondaryColor, setSecondaryColor] = useState('#A3E635');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [statusLabel, setStatusLabel] = useState('');
  const [options, setOptions] = useState<Array<{ optionId: string; style: string; svg: string; svgDataUrl: string }>>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ai-studio/logos/generate', {
        nameEn,
        nameTa: nameTa || undefined,
        sport,
        locality,
        primaryColor,
        secondaryColor,
      });
      if (res.data?.success && res.data.data) {
        setOptions(res.data.data.options || []);
        setStatusLabel(res.data.data.aiStatusLabel || '');
        setSelectedIdx(0);
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Logo generation failed');
    } finally {
      setLoading(false);
    }
  };

  const selected = options[selectedIdx];

  const handleDownloadSvg = () => {
    if (!selected) return;
    const blob = new Blob([selected.svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nameEn.replace(/\s+/g, '-').toLowerCase()}-${selected.style.toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    if (!selected) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0, 512, 512);
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `${nameEn.replace(/\s+/g, '-').toLowerCase()}-${selected.style.toLowerCase()}.png`;
      a.click();
    };
    img.src = selected.svgDataUrl;
  };

  const handleApply = async () => {
    if (!selected) return;
    setApplying(true);
    setError('');
    try {
      await api.post('/ai-studio/logos/apply', {
        targetType,
        targetId,
        nameEn,
        nameTa: nameTa || undefined,
        sport,
        locality,
        style: selected.style,
        primaryColor,
        secondaryColor,
        svgDataUrl: selected.svgDataUrl,
      });
      onApplied?.(selected.svgDataUrl);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to apply logo');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A3E635]" /> AI Logo Studio ({targetType})
            </h3>
            {statusLabel && <p className="text-[11px] text-amber-300 mt-0.5">{statusLabel}</p>}
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Name (English) *"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={nameTa}
            onChange={(e) => setNameTa(e.target.value)}
            placeholder="Name (தமிழ் - optional)"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={sport}
            onChange={(e) => setSport(e.target.value)}
            placeholder="Sport"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            placeholder="Locality"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
          />
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
            <Palette className="w-3.5 h-3.5 text-slate-400" />
            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-7 h-7 rounded bg-transparent" title="Primary" />
            <input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="w-7 h-7 rounded bg-transparent" title="Accent" />
            <span className="text-[11px] text-slate-400">Colours</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[42px] rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> {loading ? 'Generating...' : 'Generate 6 Options'}
          </button>
        </form>

        {options.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {options.map((opt, idx) => (
                <button
                  key={opt.optionId}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                    selectedIdx === idx
                      ? 'bg-[#064E3B]/50 border-[#A3E635]'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <img src={opt.svgDataUrl} alt={opt.style} className="w-16 h-16 rounded-xl" />
                  <span className="text-[10px] font-black text-slate-200">{opt.style}</span>
                </button>
              ))}
            </div>

            {selected && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> SVG
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> PNG
                  </button>
                </div>
                <button
                  type="button"
                  disabled={applying}
                  onClick={handleApply}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> {applying ? 'Applying...' : 'Apply Instantly'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
