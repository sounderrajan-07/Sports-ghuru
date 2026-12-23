import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Database,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api.js';

type CurationTab = 'sections' | 'featured' | 'banners' | 'master';
type FeaturedKind = 'tournaments' | 'articles' | 'academies' | 'athletes';
type MasterCategory = 'SPORT' | 'ARTICLE_CATEGORY' | 'CHENNAI_AREA' | 'AGE_GROUP';

export const AdminCurationPanel: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [tab, setTab] = useState<CurationTab>('sections');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [sections, setSections] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [ticker, setTicker] = useState({ enabled: true, maxItems: 8, speedSec: 28 });
  const [featuredKind, setFeaturedKind] = useState<FeaturedKind>('tournaments');
  const [featuredPool, setFeaturedPool] = useState<Record<FeaturedKind, any[]>>({
    tournaments: [],
    articles: [],
    academies: [],
    athletes: [],
  });
  const [masterCategory, setMasterCategory] = useState<MasterCategory>('SPORT');
  const [masterData, setMasterData] = useState<any[]>([]);

  // New Banner form
  const [bannerForm, setBannerForm] = useState({
    title: '',
    imageUrl: '',
    linkUrl: '',
    position: 'HERO_TOP',
    audience: 'ALL',
    startsAt: '',
    endsAt: '',
  });

  // New Master Data item
  const [newMasterLabel, setNewMasterLabel] = useState('');

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadCuration = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/curation');
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        setSections(d.sections || []);
        setBanners(d.banners || []);
        if (d.ticker) setTicker(d.ticker);
        setFeaturedPool({
          tournaments: d.tournaments || [],
          articles: d.articles || [],
          academies: d.academies || [],
          athletes: d.athletes || [],
        });
        setMasterData(d.masterData || []);
      }
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to load curation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCuration();
  }, []);

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setSections(copy.map((s, i) => ({ ...s, orderIndex: i })));
  };

  const saveSections = async () => {
    setSaving(true);
    try {
      await api.put('/admin/curation/sections', {
        sections: sections.map((s, i) => ({
          sectionKey: s.sectionKey,
          title: s.title,
          isEnabled: Boolean(s.isEnabled),
          orderIndex: i,
        })),
      });
      showNotice('ok', 'Homepage section order & visibility saved.');
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to save sections');
    } finally {
      setSaving(false);
    }
  };

  const saveTicker = async () => {
    setSaving(true);
    try {
      await api.put('/admin/curation/ticker', ticker);
      showNotice('ok', 'Live ticker controls updated.');
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to save ticker');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeaturedItem = (kind: FeaturedKind, id: string) => {
    setFeaturedPool((prev) => {
      const list = prev[kind].map((it) => (it.id === id ? { ...it, isFeatured: !it.isFeatured } : it));
      return { ...prev, [kind]: list };
    });
  };

  const moveFeaturedItem = (kind: FeaturedKind, id: string, dir: -1 | 1) => {
    setFeaturedPool((prev) => {
      const featured = prev[kind].filter((x) => x.isFeatured);
      const rest = prev[kind].filter((x) => !x.isFeatured);
      const idx = featured.findIndex((x) => x.id === id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= featured.length) return prev;
      const [item] = featured.splice(idx, 1);
      featured.splice(nextIdx, 0, item);
      return { ...prev, [kind]: [...featured, ...rest] };
    });
  };

  const saveFeatured = async () => {
    setSaving(true);
    try {
      const ids = featuredPool[featuredKind].filter((x) => x.isFeatured).map((x) => x.id);
      await api.put(`/admin/curation/featured/${featuredKind}`, { ids });
      showNotice('ok', `Featured ${featuredKind} order saved.`);
      await loadCuration();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to save featured order');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/admin/curation/banners', {
        ...bannerForm,
        startsAt: bannerForm.startsAt || null,
        endsAt: bannerForm.endsAt || null,
      });
      setBannerForm({ title: '', imageUrl: '', linkUrl: '', position: 'HERO_TOP', audience: 'ALL', startsAt: '', endsAt: '' });
      showNotice('ok', 'Banner created.');
      await loadCuration();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Banner creation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMasterItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMasterLabel.trim()) return;
    setSaving(true);
    try {
      await api.post('/admin/master-data', { category: masterCategory, label: newMasterLabel.trim() });
      setNewMasterLabel('');
      showNotice('ok', 'Master data item added.');
      await loadCuration();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to add item');
    } finally {
      setSaving(false);
    }
  };

  const toggleMasterActive = async (item: any) => {
    await api.patch(`/admin/master-data/${item.id}`, { isActive: !item.isActive });
    await loadCuration();
  };

  const activeMasterRows = masterData.filter((m) => m.category === masterCategory);
  const currentFeaturedList = featuredPool[featuredKind] || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Homepage Curation, Banners &amp; Master Data</h2>
          <p className="text-xs text-slate-400">
            Control homepage section order &amp; visibility, featured picks, promotional banners, live ticker, and platform master data.
          </p>
        </div>
        <button
          type="button"
          onClick={loadCuration}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            toast.type === 'ok'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'sections', label: 'Homepage Sections', Icon: LayoutTemplate },
          { id: 'featured', label: 'Featured Picks', Icon: Star },
          { id: 'banners', label: 'Banners & Ticker', Icon: ImageIcon },
          { id: 'master', label: 'Master Data', Icon: Database },
        ].map((t) => {
          const Icon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as CurationTab)}
              className={`min-h-[44px] shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 border ${
                tab === t.id
                  ? 'bg-[#064E3B] border-[#10B981]/60 text-[#A3E635]'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. HOMEPAGE SECTIONS */}
      {tab === 'sections' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white">Section Order &amp; Visibility</h3>
            <button
              type="button"
              disabled={saving}
              onClick={saveSections}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> Save Order
            </button>
          </div>
          <div className="space-y-2">
            {sections.map((s, idx) => (
              <div key={s.sectionKey} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-800 text-slate-300 text-xs font-black flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{s.title}</div>
                    <div className="text-[11px] font-mono text-slate-500">{s.sectionKey}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    disabled={idx === 0}
                    className="min-h-[40px] px-2.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    disabled={idx === sections.length - 1}
                    className="min-h-[40px] px-2.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) =>
                        prev.map((x) => (x.sectionKey === s.sectionKey ? { ...x, isEnabled: !x.isEnabled } : x))
                      )
                    }
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                      s.isEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {s.isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {s.isEnabled ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. FEATURED PICKS */}
      {tab === 'featured' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(['tournaments', 'articles', 'academies', 'athletes'] as FeaturedKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFeaturedKind(k)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold capitalize ${
                    featuredKind === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={saveFeatured}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> Save Featured Order
            </button>
          </div>
          <div className="space-y-2">
            {currentFeaturedList.map((item) => (
              <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {item.title || item.name || item.displayName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {item.sport || item.athleteCode || item.status || 'Active'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {item.isFeatured && (
                    <>
                      <button
                        type="button"
                        onClick={() => moveFeaturedItem(featuredKind, item.id, -1)}
                        className="min-h-[36px] px-2 rounded-lg bg-slate-800 text-slate-300"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFeaturedItem(featuredKind, item.id, 1)}
                        className="min-h-[36px] px-2 rounded-lg bg-slate-800 text-slate-300"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleFeaturedItem(featuredKind, item.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold ${
                      item.isFeatured ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.isFeatured ? '★ Featured' : 'Pin Featured'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. BANNERS & LIVE TICKER */}
      {tab === 'banners' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400" /> Live Score Ticker Controls
              </h3>
              <button
                type="button"
                onClick={saveTicker}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black"
              >
                Save Ticker
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-200 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={ticker.enabled}
                  onChange={(e) => setTicker({ ...ticker, enabled: e.target.checked })}
                />
                Ticker Enabled Publicly
              </label>
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                <span className="block text-[10px] font-bold text-slate-400">Max Live Matches</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={ticker.maxItems}
                  onChange={(e) => setTicker({ ...ticker, maxItems: Number(e.target.value) })}
                  className="w-full bg-transparent text-xs text-white font-bold outline-none"
                />
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                <span className="block text-[10px] font-bold text-slate-400">Scroll Speed (sec)</span>
                <input
                  type="number"
                  min={8}
                  max={120}
                  value={ticker.speedSec}
                  onChange={(e) => setTicker({ ...ticker, speedSec: Number(e.target.value) })}
                  className="w-full bg-transparent text-xs text-white font-bold outline-none"
                />
              </div>
            </div>
          </div>

          <form onSubmit={handleCreateBanner} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-black text-white">Create Homepage Banner</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Banner Title *"
                value={bannerForm.title}
                onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="url"
                required
                placeholder="Banner Image URL *"
                value={bannerForm.imageUrl}
                onChange={(e) => setBannerForm({ ...bannerForm, imageUrl: e.target.value })}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Destination Link (e.g. /tournaments)"
                value={bannerForm.linkUrl}
                onChange={(e) => setBannerForm({ ...bannerForm, linkUrl: e.target.value })}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <select
                value={bannerForm.position}
                onChange={(e) => setBannerForm({ ...bannerForm, position: e.target.value })}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="HERO_TOP">HERO_TOP</option>
                <option value="MID_PAGE">MID_PAGE</option>
                <option value="FOOTER_STRIP">FOOTER_STRIP</option>
              </select>
            </div>
            <button type="submit" disabled={saving} className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Banner
            </button>
          </form>

          <div className="space-y-2">
            {banners.map((b) => (
              <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={b.imageUrl} alt={b.title} className="w-16 h-10 rounded-lg object-cover bg-slate-800" />
                  <div>
                    <div className="text-xs font-bold text-white">{b.title}</div>
                    <div className="text-[11px] text-slate-400">{b.position} • {b.audience}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => { await api.patch(`/admin/curation/banners/${b.id}`, { isActive: !b.isActive }); loadCuration(); }}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold ${b.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}
                  >
                    {b.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => { await api.delete(`/admin/curation/banners/${b.id}`); loadCuration(); }}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. MASTER DATA */}
      {tab === 'master' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['SPORT', 'Sports'],
                ['ARTICLE_CATEGORY', 'Article Categories'],
                ['CHENNAI_AREA', 'Chennai Areas'],
                ['AGE_GROUP', 'Age Groups'],
              ] as Array<[MasterCategory, string]>
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMasterCategory(cat)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold ${
                  masterCategory === cat ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddMasterItem} className="flex gap-2">
            <input
              type="text"
              required
              value={newMasterLabel}
              onChange={(e) => setNewMasterLabel(e.target.value)}
              placeholder={`Add new ${masterCategory.toLowerCase().replace('_', ' ')}...`}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
            <button type="submit" disabled={saving} className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {activeMasterRows.map((m) => (
              <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                <span className={`text-xs font-bold truncate ${m.isActive ? 'text-white' : 'text-slate-500 line-through'}`}>
                  {m.label}
                </span>
                <button
                  type="button"
                  onClick={() => toggleMasterActive(m)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${
                    m.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {m.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
