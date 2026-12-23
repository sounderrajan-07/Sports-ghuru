import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.js';

interface MediaLibraryPanelProps {
  onSelectUrl?: (asset: { url: string; altText?: string; credit?: string }) => void;
}

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({ onSelectUrl }) => {
  const toast = useToast();
  const [assets, setAssets] = useState<any[]>([]);
  const [url, setUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [credit, setCredit] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/admin/media');
      if (res.data?.success) setAssets(res.data.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Only PNG, JPEG, or WEBP images are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setSaving(true);
    try {
      const res = await api.post('/admin/media', {
        url: url.trim(),
        altText: altText.trim() || undefined,
        credit: credit.trim() || undefined,
      });
      if (res.data?.success) {
        toast.success('Media asset saved to library');
        setUrl('');
        setAltText('');
        setCredit('');
        load();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to upload media');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleAdd} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="font-black text-white text-sm flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-[#10B981]" /> Media Library (PNG / JPEG / WEBP ≤ 2 MB)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste image URL or upload file..."
            className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
          />
          <label className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#10B981]" /> Upload File
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFile} className="hidden" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Alt text (accessibility)"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
          />
          <input
            type="text"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Photo credit"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
          />
          <button
            type="submit"
            disabled={saving || !url.trim()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add to Library
          </button>
        </div>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {assets.map((a) => (
          <div key={a.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between">
            <img src={a.url} alt={a.altText || 'Media asset'} className="w-full h-28 object-cover bg-slate-950" />
            <div className="p-2.5 space-y-2">
              <div className="font-bold text-white truncate">{a.altText || 'Untitled Asset'}</div>
              <div className="text-[10px] text-slate-400 truncate">{a.credit || a.mimeType}</div>
              <div className="flex items-center justify-between gap-1.5">
                {onSelectUrl && (
                  <button
                    type="button"
                    onClick={() => onSelectUrl({ url: a.url, altText: a.altText, credit: a.credit })}
                    className="px-2.5 py-1 rounded-lg bg-[#064E3B] text-[#A3E635] font-bold text-[11px]"
                  >
                    Use Cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await api.delete(`/admin/media/${a.id}`);
                    load();
                  }}
                  className="p-1.5 rounded-lg bg-red-500/15 text-red-300 ml-auto"
                  title="Delete asset"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
