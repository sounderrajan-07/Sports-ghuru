import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  X,
} from 'lucide-react';
import { api } from '../../lib/api.js';

export type ManagedEntityType =
  | 'users'
  | 'academies'
  | 'coaches'
  | 'officials'
  | 'scorers'
  | 'athletes'
  | 'tournaments'
  | 'events'
  | 'camps'
  | 'courses'
  | 'facilities';

interface EntityManagerPanelProps {
  entityType: ManagedEntityType;
  title: string;
  subtitle?: string;
  userRole?: string;
  switcherTypes?: Array<{ type: ManagedEntityType; label: string }>;
  onChanged?: () => void;
}

const CREATE_FIELDS: Record<ManagedEntityType, Array<{ key: string; label: string; type?: string; required?: boolean; placeholder?: string }>> = {
  users: [
    { key: 'fullName', label: 'Full Name', required: true },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'phone', label: 'Phone', required: true },
    { key: 'role', label: 'Role (SUPER_ADMIN, SPORTS_ADMIN, EDITOR, MODERATOR, VIEWER, PLAYER)', placeholder: 'PLAYER' },
  ],
  academies: [
    { key: 'name', label: 'Academy Name', required: true },
    { key: 'sports', label: 'Sports (comma-separated)', placeholder: 'Cricket, Football' },
    { key: 'primaryPhone', label: 'Primary Phone', required: true },
    { key: 'primaryEmail', label: 'Primary Email', type: 'email', required: true },
    { key: 'description', label: 'Description' },
  ],
  coaches: [
    { key: 'fullName', label: 'Coach Name', required: true },
    { key: 'sport', label: 'Sport', required: true, placeholder: 'Cricket' },
    { key: 'specialisation', label: 'Specialisation', required: true, placeholder: 'Batting / Fitness' },
    { key: 'city', label: 'City', placeholder: 'Chennai' },
    { key: 'locality', label: 'Locality', placeholder: 'Adyar' },
    { key: 'contactPhone', label: 'Phone', required: true },
    { key: 'contactEmail', label: 'Email', type: 'email', required: true },
  ],
  officials: [
    { key: 'fullName', label: 'Official Name', required: true },
    { key: 'primaryRole', label: 'Role (UMPIRE, REFEREE, MATCH_REFEREE, SCORER)', placeholder: 'UMPIRE' },
    { key: 'sport', label: 'Primary Sport', placeholder: 'Cricket' },
    { key: 'city', label: 'City', placeholder: 'Chennai' },
    { key: 'certification', label: 'Certification' },
  ],
  scorers: [
    { key: 'scorerName', label: 'Scorer Name', required: true },
    { key: 'sport', label: 'Sport', placeholder: 'Cricket' },
    { key: 'city', label: 'City', placeholder: 'Chennai' },
    { key: 'rateInrPerMatch', label: 'Rate (INR)', type: 'number', placeholder: '500' },
  ],
  athletes: [
    { key: 'displayName', label: 'Athlete Name', required: true },
    { key: 'sport', label: 'Primary Sport', placeholder: 'Cricket' },
    { key: 'city', label: 'City', placeholder: 'Chennai' },
    { key: 'ageCategory', label: 'Age Category', placeholder: 'U19' },
  ],
  tournaments: [
    { key: 'title', label: 'Tournament Title', required: true },
    { key: 'sport', label: 'Sport', placeholder: 'Cricket' },
    { key: 'venue', label: 'Venue', placeholder: 'Chennai' },
    { key: 'startDate', label: 'Start Date', type: 'date' },
    { key: 'endDate', label: 'End Date', type: 'date' },
  ],
  events: [
    { key: 'title', label: 'Competition Title', required: true },
    { key: 'sport', label: 'Sport', placeholder: 'Athletics' },
    { key: 'eventType', label: 'Type (CHAMPIONSHIP, MARATHON, LEAGUE)', placeholder: 'CHAMPIONSHIP' },
    { key: 'venue', label: 'Venue', placeholder: 'Nehru Stadium' },
  ],
  camps: [
    { key: 'title', label: 'Camp Title', required: true },
    { key: 'sport', label: 'Sport', placeholder: 'Cricket' },
    { key: 'location', label: 'Location', placeholder: 'Velachery' },
    { key: 'feeInr', label: 'Fee (INR)', type: 'number', placeholder: '1500' },
  ],
  courses: [
    { key: 'title', label: 'Course Title', required: true },
    { key: 'sport', label: 'Sport', placeholder: 'Badminton' },
    { key: 'level', label: 'Level (Beginner, Intermediate, Elite)', placeholder: 'Beginner' },
    { key: 'feeInr', label: 'Fee (INR)', type: 'number', placeholder: '2500' },
  ],
  facilities: [
    { key: 'name', label: 'Facility Name', required: true },
    { key: 'facilityType', label: 'Type (Turf, Court, Nets)', placeholder: 'Turf' },
    { key: 'sport', label: 'Sport', placeholder: 'Football' },
    { key: 'locality', label: 'Locality', placeholder: 'Anna Nagar' },
    { key: 'hourlyRateInr', label: 'Hourly Rate (INR)', type: 'number', placeholder: '1000' },
  ],
};

export const EntityManagerPanel: React.FC<EntityManagerPanelProps> = ({
  entityType: initialType,
  title,
  subtitle,
  userRole,
  switcherTypes,
  onChanged,
}) => {
  const [entityType, setEntityType] = useState<ManagedEntityType>(initialType);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<Record<string, any>>({});
  const [editItem, setEditItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [profileModal, setProfileModal] = useState<{ record: any; history: any[]; revealed?: Record<string, any> } | null>(null);
  const [statusModal, setStatusModal] = useState<{ item: any; action: 'SUSPEND' | 'HIDE'; label: string } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [saving, setSaving] = useState(false);

  const isViewer = userRole === 'VIEWER';

  useEffect(() => {
    setEntityType(initialType);
  }, [initialType]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadRows = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const res = await api.get(`/admin/entities/${entityType}?${params.toString()}`);
      if (res.data?.success) setRows(res.data.data || []);
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Failed to load records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
  }, [entityType, statusFilter]);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ format: 'csv' });
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const res = await api.get(`/admin/entities/${entityType}?${params.toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sports-ghuru-${entityType}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showNotice('err', 'CSV export failed');
    }
  };

  const handleOpenProfile = async (item: any) => {
    try {
      const res = await api.get(`/admin/entities/${entityType}/${item.id}`);
      if (res.data?.success) {
        setProfileModal(res.data.data);
      }
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Could not load profile');
    }
  };

  const handleRevealPii = async (id: string) => {
    try {
      const res = await api.get(`/admin/entities/${entityType}/${id}/sensitive`);
      if (res.data?.success && profileModal) {
        setProfileModal({ ...profileModal, revealed: res.data.data });
        showNotice('ok', 'Sensitive fields revealed and audit-logged.');
      }
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Not authorized to reveal PII');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/admin/entities/${entityType}`, createForm);
      setCreateOpen(false);
      setCreateForm({});
      showNotice('ok', 'Record created successfully.');
      await loadRows();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Create failed');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      await api.patch(`/admin/entities/${entityType}/${editItem.id}`, editForm);
      setEditItem(null);
      showNotice('ok', 'Record updated and audit-logged.');
      await loadRows();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (item: any, action: string, reason?: string) => {
    try {
      await api.patch(`/admin/entities/${entityType}/${item.id}/status`, { action, reason });
      setStatusModal(null);
      setReasonText('');
      showNotice('ok', `Action ${action} applied.`);
      await loadRows();
      onChanged?.();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Status change failed');
    }
  };

  const handlePasswordReset = async (userId: string) => {
    try {
      await api.post(`/admin/users/${userId}/reset-password`);
      showNotice('ok', 'Password reset triggered and user notified.');
      await loadRows();
    } catch (err: any) {
      showNotice('err', err?.response?.data?.error?.message || 'Reset failed');
    }
  };

  const getTitle = (r: any) => r.fullName || r.name || r.title || r.displayName || r.scorerName || r.id;
  const getStatus = (r: any) => r.status || r.verificationStatus || (r.isVerified ? 'VERIFIED' : 'PENDING');

  const fields = CREATE_FIELDS[entityType] || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          {!isViewer && (
            <button
              type="button"
              onClick={() => {
                setCreateForm({});
                setCreateOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Create New
            </button>
          )}
        </div>
      </div>

      {switcherTypes && (
        <div className="flex flex-wrap gap-2">
          {switcherTypes.map((st) => (
            <button
              key={st.type}
              type="button"
              onClick={() => setEntityType(st.type)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                entityType === st.type
                  ? 'bg-[#064E3B] border-[#10B981]/60 text-[#A3E635]'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      )}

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

      {/* Search & Filter bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadRows()}
            placeholder={`Search ${entityType}...`}
            className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PENDING">PENDING</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="UPCOMING">UPCOMING</option>
          <option value="PUBLISHED">PUBLISHED</option>
        </select>
        <button
          type="button"
          onClick={loadRows}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Filter
        </button>
      </div>

      {/* Rows */}
      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
          Loading {entityType}...
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
          No {entityType} found matching filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => {
            const st = getStatus(r);
            return (
              <div
                key={r.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-sm text-white truncate">{getTitle(r)}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-800 text-emerald-300">
                      {st}
                    </span>
                    {r.role && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-950 text-blue-300 border border-blue-500/30">
                        {r.role}
                      </span>
                    )}
                    {r.isFeatured && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300">
                        FEATURED
                      </span>
                    )}
                    {r.isHidden && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-700 text-slate-300">
                        HIDDEN
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate">
                    {r.sport || r.primaryRole || r.facilityType || r.email || r.city || r.id}
                    {r.lastLoginAt ? ` • Last login: ${new Date(r.lastLoginAt).toLocaleString()}` : ''}
                    {r.suspendedReason || r.rejectionReason ? ` • Reason: ${r.suspendedReason || r.rejectionReason}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(r)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Profile
                  </button>
                  {!isViewer && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditItem(r);
                          const init: Record<string, any> = {};
                          fields.forEach((f) => {
                            if (r[f.key] !== undefined) init[f.key] = r[f.key];
                          });
                          setEditForm(init);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      {entityType !== 'users' && (
                        <button
                          type="button"
                          onClick={() => handleStatusAction(r, r.isFeatured ? 'UNFEATURE' : 'FEATURE')}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Star className="w-3.5 h-3.5" /> {r.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                      )}
                      {entityType !== 'users' && (
                        <button
                          type="button"
                          onClick={() =>
                            r.isHidden
                              ? handleStatusAction(r, 'UNHIDE')
                              : setStatusModal({ item: r, action: 'HIDE', label: `Hide ${getTitle(r)}` })
                          }
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <EyeOff className="w-3.5 h-3.5" /> {r.isHidden ? 'Unhide' : 'Hide'}
                        </button>
                      )}
                      {st === 'SUSPENDED' ? (
                        <button
                          type="button"
                          onClick={() => handleStatusAction(r, 'REACTIVATE')}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Reactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStatusModal({ item: r, action: 'SUSPEND', label: `Suspend ${getTitle(r)}` })}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" /> Suspend
                        </button>
                      )}
                      {entityType === 'users' && (
                        <button
                          type="button"
                          onClick={() => handlePasswordReset(r.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 text-purple-300 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Reset PW
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Create {entityType.slice(0, -1)}</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {fields.map((f) => (
              <div key={f.key}>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {f.label} {f.required ? '*' : ''}
                </label>
                <input
                  type={f.type || 'text'}
                  required={f.required}
                  placeholder={f.placeholder}
                  value={createForm[f.key] ?? ''}
                  onChange={(e) => setCreateForm({ ...createForm, [f.key]: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] text-slate-950 text-xs font-black">
                {saving ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT MODAL */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Edit {getTitle(editItem)}</h3>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {fields.map((f) => (
              <div key={f.key}>
                <label className="block text-xs font-bold text-slate-300 mb-1">{f.label}</label>
                <input
                  type={f.type || 'text'}
                  value={editForm[f.key] ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, [f.key]: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditItem(null)} className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FULL PROFILE + AUDIT HISTORY MODAL */}
      {profileModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Full Profile: {getTitle(profileModal.record)}</h3>
              <button type="button" onClick={() => setProfileModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {!isViewer && (
              <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" /> Sensitive PII access is audit-logged
                </span>
                <button
                  type="button"
                  onClick={() => handleRevealPii(profileModal.record.id)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold"
                >
                  Reveal &amp; Log PII
                </button>
              </div>
            )}
            {profileModal.revealed && (
              <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-200">
                <strong>Revealed PII:</strong> {JSON.stringify(profileModal.revealed)}
              </div>
            )}
            <div className="divide-y divide-slate-800">
              {Object.entries(profileModal.record).map(([k, v]) => (
                <div key={k} className="py-1.5 flex justify-between gap-3 text-xs">
                  <span className="text-slate-400 font-bold">{k}</span>
                  <span className="text-slate-200 text-right break-all max-w-md">
                    {typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—')}
                  </span>
                </div>
              ))}
            </div>
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">Audit History ({profileModal.history.length})</h4>
              {profileModal.history.length === 0 ? (
                <p className="text-xs text-slate-500">No audit entries recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {profileModal.history.map((h) => (
                    <div key={h.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs flex justify-between gap-2">
                      <span className="font-bold text-emerald-300">{h.action}</span>
                      <span className="text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUSPEND / HIDE REASON MODAL */}
      {statusModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleStatusAction(statusModal.item, statusModal.action, reasonText.trim());
            }}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">{statusModal.label}</h3>
              <button type="button" onClick={() => setStatusModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Mandatory Reason *</label>
              <textarea
                rows={3}
                required
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Enter reason (audit-logged)..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setStatusModal(null)} className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black">
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
