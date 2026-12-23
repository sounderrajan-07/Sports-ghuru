import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Save, Search, Shield } from 'lucide-react';
import { api } from '../../lib/api.js';

const ROLES = ['SUPER_ADMIN', 'SPORTS_ADMIN', 'EDITOR', 'MODERATOR', 'VIEWER'] as const;
const CAPABILITIES = [
  'overview',
  'news',
  'media',
  'banners',
  'scores',
  'tournaments',
  'events',
  'verification',
  'users',
  'academies',
  'coaches',
  'officials',
  'programs',
  'athletes',
  'trials',
  'settings',
  'roles',
  'audit-logs',
] as const;

export const AdminRbacPanel: React.FC<{ userRole?: string }> = ({ userRole }) => {
  const [matrix, setMatrix] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.get('/admin/settings').then((res) => {
      if (res.data?.success && res.data.data?.settings?.rbacMatrix) {
        setMatrix(res.data.data.settings.rbacMatrix);
      }
    }).catch(() => {});
  }, []);

  const toggleCap = (role: string, cap: string) => {
    if (role === 'SUPER_ADMIN' || userRole !== 'SUPER_ADMIN') return;
    setMatrix((prev) => {
      const curr = new Set(prev[role] || []);
      if (curr.has(cap)) curr.delete(cap);
      else curr.add(cap);
      return { ...prev, [role]: Array.from(curr) };
    });
  };

  const saveMatrix = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings/rbacMatrix', matrix);
      setNotice('RBAC permissions matrix saved & audit-logged.');
      setTimeout(() => setNotice(null), 4000);
    } catch (err: any) {
      setNotice(err?.response?.data?.error?.message || 'Only SUPER_ADMIN can save RBAC matrix.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-400" /> Roles &amp; Permissions Matrix
          </h2>
          <p className="text-xs text-slate-400">Server-side role permissions enforced across all Admin APIs.</p>
        </div>
        {userRole === 'SUPER_ADMIN' && (
          <button
            type="button"
            disabled={saving}
            onClick={saveMatrix}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Save Matrix
          </button>
        )}
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
          {notice}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950 text-slate-400 uppercase font-black">
            <tr>
              <th className="px-4 py-3">Module / Section</th>
              {ROLES.map((r) => (
                <th key={r} className="px-3 py-3 text-center">{r}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {CAPABILITIES.map((cap) => (
              <tr key={cap}>
                <td className="px-4 py-2.5 font-bold text-white capitalize">{cap}</td>
                {ROLES.map((r) => {
                  const checked = (matrix[r] || []).includes(cap);
                  return (
                    <td key={r} className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={r === 'SUPER_ADMIN' || userRole !== 'SUPER_ADMIN'}
                        onChange={() => toggleCap(r, cap)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminAuditLogsPanel: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [resourceType, setResourceType] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (resourceType !== 'ALL') params.set('resourceType', resourceType);
      const res = await api.get(`/admin/audit-logs?${params.toString()}`);
      if (res.data?.success) setLogs(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [resourceType]);

  const exportCsv = async () => {
    const params = new URLSearchParams({ format: 'csv' });
    if (q.trim()) params.set('q', q.trim());
    if (resourceType !== 'ALL') params.set('resourceType', resourceType);
    const res = await api.get(`/admin/audit-logs?${params.toString()}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sports-ghuru-audit-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Platform Audit Logs</h2>
          <p className="text-xs text-slate-400">Search, filter, and export immutable admin actions.</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
            placeholder="Search action, actor, or resource ID..."
            className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
        <select
          value={resourceType}
          onChange={(e) => setResourceType(e.target.value)}
          className="min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="ALL">All Resource Types</option>
          <option value="PlatformSetting">PlatformSetting</option>
          <option value="SubscriptionPlan">SubscriptionPlan</option>
          <option value="BroadcastLog">BroadcastLog</option>
          <option value="Academy">Academy</option>
          <option value="CoachProfile">CoachProfile</option>
          <option value="ScoringMatch">ScoringMatch</option>
          <option value="NewsArticle">NewsArticle</option>
        </select>
        <button type="button" onClick={loadLogs} className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Filter
        </button>
      </div>

      <div className="space-y-2">
        {logs.map((l) => (
          <div key={l.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="font-black text-emerald-300">{l.action}</span>
              <span className="text-slate-400"> • {l.resourceType} {l.resourceId ? `(${l.resourceId.slice(0, 8)})` : ''}</span>
              <div className="text-[11px] text-slate-400 truncate">
                Actor: {l.user?.fullName || 'System'} ({l.user?.role || 'SYS'}) {l.detailsJson ? `• ${l.detailsJson}` : ''}
              </div>
            </div>
            <span className="text-[11px] text-slate-500 shrink-0">{new Date(l.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
