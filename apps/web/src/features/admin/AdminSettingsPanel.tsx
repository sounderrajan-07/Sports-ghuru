import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Database,
  Download,
  Flag,
  Globe,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api.js';

type SettingsTab = 'general' | 'plans' | 'flags' | 'notifications' | 'exports' | 'health';

export const AdminSettingsPanel: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [settings, setSettings] = useState<Record<string, any>>({});
  const [plans, setPlans] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [broadcastLogs, setBroadcastLogs] = useState<any[]>([]);
  const [health, setHealth] = useState<any>(null);

  const [broadcast, setBroadcast] = useState({
    segment: 'ALL',
    channel: 'IN_APP',
    templateKey: '',
    title: '',
    message: '',
  });
  const [previewResult, setPreviewResult] = useState<any | null>(null);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/settings');
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        setSettings(d.settings || {});
        setPlans(d.plans || []);
        setTemplates(d.templates || []);
        setBroadcastLogs(d.broadcastLogs || []);
        setHealth(d.systemHealth || null);
      }
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveGroup = async (group: string) => {
    setSaving(true);
    try {
      await api.put(`/admin/settings/${group}`, settings[group] || {});
      showNotice('ok', `${group} settings saved & audit-logged.`);
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || `Failed to save ${group}`);
    } finally {
      setSaving(false);
    }
  };

  const savePlan = async (plan: any) => {
    setSaving(true);
    try {
      await api.put(`/admin/plans/${plan.id}`, {
        priceInr: Number(plan.priceInr),
        maxLocations: Number(plan.maxLocations),
        maxCoaches: Number(plan.maxCoaches),
        hasPriorityListing: Boolean(plan.hasPriorityListing),
        isActive: Boolean(plan.isActive),
      });
      showNotice('ok', `Plan ${plan.tier} updated & audit-logged.`);
      await loadSettings();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to update plan');
    } finally {
      setSaving(false);
    }
  };

  const handleBroadcast = async (preview: boolean) => {
    if (!broadcast.title.trim() || !broadcast.message.trim()) {
      showNotice('err', 'Title and message are required.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/admin/notifications/broadcast', { ...broadcast, preview });
      if (preview) {
        setPreviewResult(res.data.data);
      } else {
        setPreviewResult(null);
        setBroadcast({ ...broadcast, title: '', message: '' });
        showNotice('ok', `Broadcast sent to ${res.data.data.recipientCount} users.`);
        await loadSettings();
      }
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Broadcast failed');
    } finally {
      setSaving(false);
    }
  };

  const downloadExport = async (dataset: string) => {
    const res = await api.get(`/admin/exports/${dataset}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sports-ghuru-${dataset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateField = (group: string, key: string, val: any) => {
    setSettings((prev) => ({
      ...prev,
      [group]: { ...(prev[group] || {}), [key]: val },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Platform Settings, Plans, Flags &amp; Broadcasts</h2>
          <p className="text-xs text-slate-400">All changes require confirmation, take effect publicly, and are recorded in the Audit Log.</p>
        </div>
        <button
          type="button"
          onClick={loadSettings}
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
          { id: 'general', label: 'Branding, SEO & Rules', Icon: Settings },
          { id: 'plans', label: 'Plans & Limits', Icon: Sparkles },
          { id: 'flags', label: 'Feature Flags & Maintenance', Icon: Flag },
          { id: 'notifications', label: 'Templates & Broadcast', Icon: Bell },
          { id: 'exports', label: 'Data Exports', Icon: Download },
          { id: 'health', label: 'System Health', Icon: Activity },
        ].map((t) => {
          const Icon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as SettingsTab)}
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

      {/* 1. GENERAL / BRANDING / SEO / LANGUAGES / SCORING / REGISTRATION */}
      {tab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* General & Branding */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">General &amp; Branding</h3>
              <button type="button" disabled={saving} onClick={() => saveGroup('general')} className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1">
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>
            {[
              ['siteName', 'Site Name'],
              ['tagline', 'Tagline'],
              ['logoUrl', 'Custom Logo URL (overrides default icon)'],
              ['contactEmail', 'Support Email'],
              ['contactPhone', 'Support Phone'],
              ['socialInstagram', 'Instagram URL'],
            ].map(([k, label]) => (
              <div key={k}>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">{label}</label>
                <input
                  type="text"
                  value={settings.general?.[k] ?? ''}
                  onChange={(e) => updateField('general', k, e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            ))}
          </div>

          {/* SEO & Languages */}
          <div className="space-y-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-1.5"><Globe className="w-4 h-4 text-cyan-400" /> SEO &amp; Languages</h3>
                <button type="button" disabled={saving} onClick={() => { saveGroup('seo'); saveGroup('languages'); }} className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1">
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Default Meta Title</label>
                <input
                  type="text"
                  value={settings.seo?.defaultTitle ?? ''}
                  onChange={(e) => updateField('seo', 'defaultTitle', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Default Meta Description</label>
                <textarea
                  rows={2}
                  value={settings.seo?.defaultDescription ?? ''}
                  onChange={(e) => updateField('seo', 'defaultDescription', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.languages?.tamilEnabled)}
                    onChange={(e) => updateField('languages', 'tamilEnabled', e.target.checked)}
                  />
                  Enable Tamil Language Switcher
                </label>
                <select
                  value={settings.languages?.defaultLang || 'en'}
                  onChange={(e) => updateField('languages', 'defaultLang', e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  <option value="en">Default: English</option>
                  <option value="ta">Default: Tamil</option>
                </select>
              </div>
            </div>

            {/* Scoring & Registration Defaults */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white">Scoring &amp; Registration Defaults</h3>
                <button type="button" disabled={saving} onClick={() => { saveGroup('scoring'); saveGroup('registration'); }} className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1">
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Cricket Overs</label>
                  <input type="number" value={settings.scoring?.cricketDefaultOvers ?? 20} onChange={(e) => updateField('scoring', 'cricketDefaultOvers', Number(e.target.value))} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Football Half (min)</label>
                  <input type="number" value={settings.scoring?.footballHalfMin ?? 45} onChange={(e) => updateField('scoring', 'footballHalfMin', Number(e.target.value))} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(settings.registration?.requirePhoneVerification)}
                  onChange={(e) => updateField('registration', 'requirePhoneVerification', e.target.checked)}
                />
                Require Phone Verification on Registration
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 2. PLANS & LIMITS (ENFORCED AT API) */}
      {tab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((p) => (
            <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white">{p.name}</h3>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 text-[10px] font-black">{p.tier}</span>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Price (INR/mo)</label>
                <input
                  type="number"
                  value={p.priceInr}
                  onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, priceInr: Number(e.target.value) } : x)))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Max Locations</label>
                  <input
                    type="number"
                    min={1}
                    value={p.maxLocations}
                    onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, maxLocations: Number(e.target.value) } : x)))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Max Coaches</label>
                  <input
                    type="number"
                    min={1}
                    value={p.maxCoaches}
                    onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, maxCoaches: Number(e.target.value) } : x)))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => savePlan(p)}
                className="w-full min-h-[42px] rounded-xl bg-[#10B981] text-slate-950 text-xs font-black"
              >
                Save Plan Limits
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 3. FEATURE FLAGS & MAINTENANCE MODE */}
      {tab === 'flags' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Feature Flags (Enforced Publicly)</h3>
              <button type="button" disabled={saving} onClick={() => saveGroup('featureFlags')} className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1">
                <Save className="w-3.5 h-3.5" /> Save Flags
              </button>
            </div>
            {['tournaments', 'courses', 'comments', 'registrations', 'liveScoring'].map((fk) => (
              <label key={fk} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white capitalize">
                <span>{fk.replace(/([A-Z])/g, ' $1')}</span>
                <input
                  type="checkbox"
                  checked={settings.featureFlags?.[fk] !== false}
                  onChange={(e) => updateField('featureFlags', fk, e.target.checked)}
                />
              </label>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5"><Wrench className="w-4 h-4 text-amber-400" /> Maintenance Mode</h3>
              <button type="button" disabled={saving} onClick={() => saveGroup('maintenance')} className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black inline-flex items-center gap-1">
                <Save className="w-3.5 h-3.5" /> Apply
              </button>
            </div>
            <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white">
              <span className="font-bold text-amber-300">Enable Public Maintenance Banner / Gate</span>
              <input
                type="checkbox"
                checked={Boolean(settings.maintenance?.enabled)}
                onChange={(e) => updateField('maintenance', 'enabled', e.target.checked)}
              />
            </label>
            <textarea
              rows={3}
              value={settings.maintenance?.message ?? ''}
              onChange={(e) => updateField('maintenance', 'message', e.target.value)}
              placeholder="Public maintenance notice..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* 4. NOTIFICATION TEMPLATES & BROADCAST */}
      {tab === 'notifications' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-black text-white">Broadcast to User Segment (with Preview &amp; Send Log)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select value={broadcast.segment} onChange={(e) => setBroadcast({ ...broadcast, segment: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                <option value="ALL">All Active Users</option>
                <option value="ACADEMY_OWNER">Academy Owners</option>
                <option value="COACH">Coaches</option>
                <option value="ATHLETE">Athletes</option>
                <option value="TOURNAMENT_ORGANISER">Tournament Organisers</option>
                <option value="PARENT">Parents</option>
              </select>
              <select value={broadcast.channel} onChange={(e) => setBroadcast({ ...broadcast, channel: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                <option value="IN_APP">In-App Notification</option>
                <option value="EMAIL">Email Template</option>
                <option value="WHATSAPP">WhatsApp Template</option>
              </select>
              <select
                value={broadcast.templateKey}
                onChange={(e) => {
                  const t = templates.find((x) => x.key === e.target.value);
                  setBroadcast({ ...broadcast, templateKey: e.target.value, title: t?.subject || broadcast.title, message: t?.body || broadcast.message });
                }}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">-- Optional Template --</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.key}>{t.key} ({t.channel})</option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Broadcast Title *"
              value={broadcast.title}
              onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={3}
              placeholder="Broadcast Message *"
              value={broadcast.message}
              onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={saving} onClick={() => handleBroadcast(true)} className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">
                Preview Audience
              </button>
              <button type="button" disabled={saving} onClick={() => handleBroadcast(false)} className="min-h-[42px] px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" /> Send Broadcast
              </button>
            </div>
            {previewResult && (
              <div className="bg-blue-950/40 border border-blue-500/30 rounded-xl p-3 text-xs text-blue-200 space-y-1">
                <div><strong>Preview:</strong> {previewResult.recipientCount} matching active recipients in {previewResult.segment}</div>
                <div className="text-[11px] text-slate-300">Sample: {(previewResult.sampleRecipients || []).map((u: any) => u.fullName).join(', ') || 'None'}</div>
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2">
            <h3 className="text-sm font-black text-white">Broadcast Send Log ({broadcastLogs.length})</h3>
            {broadcastLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No broadcasts sent yet.</p>
            ) : (
              broadcastLogs.map((l) => (
                <div key={l.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-white">{l.title}</span>
                    <span className="text-slate-400"> • {l.segment} ({l.channel})</span>
                  </div>
                  <span className="text-emerald-300 font-bold">{l.recipientCount} sent</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. DATA EXPORTS */}
      {tab === 'exports' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            ['users', 'Export Users CSV'],
            ['enquiries', 'Export Trial Enquiries CSV'],
            ['articles', 'Export Articles CSV'],
          ].map(([ds, label]) => (
            <button
              key={ds}
              type="button"
              onClick={() => downloadExport(ds)}
              className="bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-5 text-left space-y-2"
            >
              <Download className="w-5 h-5 text-emerald-400" />
              <div className="text-sm font-black text-white">{label}</div>
              <div className="text-xs text-slate-400">Audit-logged backup CSV download</div>
            </button>
          ))}
        </div>
      )}

      {/* 6. REAL SYSTEM HEALTH */}
      {tab === 'health' && health && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400 font-bold">API Status</div>
            <div className="text-lg font-black text-emerald-400 flex items-center gap-1.5 mt-1"><CheckCircle2 className="w-4 h-4" /> {health.api}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400 font-bold">PostgreSQL Latency</div>
            <div className="text-lg font-black text-white flex items-center gap-1.5 mt-1"><Database className="w-4 h-4 text-cyan-400" /> {health.dbLatencyMs} ms</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400 font-bold">Storage Check</div>
            <div className="text-lg font-black text-emerald-300 mt-1">{health.storage}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400 font-bold">Process Uptime / Free RAM</div>
            <div className="text-sm font-black text-white mt-1">{health.uptimeSec}s • {health.freeMemMb} MB</div>
          </div>
        </div>
      )}
    </div>
  );
};
