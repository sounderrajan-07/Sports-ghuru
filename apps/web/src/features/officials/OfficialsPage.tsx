import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, MapPin, Phone, Plus, Search, ShieldCheck, UserCheck } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useToast } from '../../context/ToastContext.js';
import { Modal } from '../../components/common/Modal.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { EmptyState, LoadingState } from '../../components/ui/States.js';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const OfficialsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const [officials, setOfficials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sport, setSport] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    primaryRole: 'UMPIRE',
    sports: ['Cricket'] as string[],
    city: 'Chennai',
    certification: '',
    experienceYears: 2,
    contactPhone: user?.phone || '',
    isAvailable: true,
    bio: '',
  });

  const loadOfficials = async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (sport !== 'ALL') p.set('sport', sport);
      if (roleFilter !== 'ALL') p.set('role', roleFilter);
      if (cityFilter.trim()) p.set('city', cityFilter.trim());
      if (verifiedOnly) p.set('verifiedOnly', 'true');
      const res = await api.get(`/officials?${p.toString()}`);
      if (res.data.success) setOfficials(res.data.data || []);
    } catch {
      setOfficials([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOfficials();
  }, [sport, roleFilter, cityFilter, verifiedOnly]);

  const openMyOfficialModal = async () => {
    setShowProfileModal(true);
    try {
      const res = await api.get('/officials/me');
      if (res.data.success && res.data.data) {
        const d = res.data.data;
        setForm({
          fullName: d.fullName || user?.fullName || '',
          primaryRole: d.primaryRole || 'UMPIRE',
          sports: Array.isArray(d.sports) && d.sports.length > 0 ? d.sports : ['Cricket'],
          city: d.city || 'Chennai',
          certification: d.certification || '',
          experienceYears: d.experienceYears ?? 1,
          contactPhone: d.contactPhone || '',
          isAvailable: Boolean(d.isAvailable),
          bio: d.bio || '',
        });
      }
    } catch {}
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/officials/me', form);
      if (res.data.success) {
        toast.success('Official profile saved!');
        setShowProfileModal(false);
        await loadOfficials();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Could not save official profile.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSport = (s: string) => {
    setForm((prev) => ({
      ...prev,
      sports: prev.sports.includes(s)
        ? prev.sports.length > 1
          ? prev.sports.filter((x) => x !== s)
          : prev.sports
        : [...prev.sports, s],
    }));
  };

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN';

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-safe-nav">
      <PageHeader
        kicker="SPORTS GHURU • OFFICIATING GUILD"
        kickerIcon={<Award className="w-4 h-4" />}
        title="Match Officials, Umpires & Certified Scorers"
        subtitle="Discover verified referees, umpires, and match scorers available for leagues, turf fixtures, and school tournaments."
        actions={
          isAuthenticated ? (
            <button
              type="button"
              onClick={openMyOfficialModal}
              className="touch-target px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> My Official Profile
            </button>
          ) : null
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              placeholder="Filter by city..."
              className="w-full min-h-[42px] bg-brand-card border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-white"
            />
          </div>
          <select
            value={sport}
            onChange={(e) => setSport(e.target.value)}
            className="min-h-[42px] bg-brand-card border border-slate-800 rounded-xl px-3 py-2 text-white"
          >
            <option value="ALL">All Sports</option>
            {SCORING_SPORTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="min-h-[42px] bg-brand-card border border-slate-800 rounded-xl px-3 py-2 text-white"
          >
            <option value="ALL">All Official Roles</option>
            <option value="UMPIRE">Umpire</option>
            <option value="REFEREE">Referee</option>
            <option value="MATCH_REFEREE">Match Referee</option>
            <option value="SCORER">Official Scorer</option>
          </select>
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`min-h-[42px] px-3 py-2 rounded-xl font-black border ${
              verifiedOnly
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-brand-card border-slate-800 text-slate-300'
            }`}
          >
            {verifiedOnly ? '✓ Verified Officials Only' : 'Show Verified Only'}
          </button>
        </div>

        {loading ? (
          <LoadingState label="Loading certified match officials..." />
        ) : officials.length === 0 ? (
          <EmptyState
            title="No Officials Listed Yet"
            description="Verified umpires, referees, and match scorers who register their official credentials appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {officials.map((o) => (
              <div key={o.id} className="bg-brand-card border border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-xs font-black uppercase">
                        {o.primaryRole.replace(/_/g, ' ')}
                      </span>
                      {o.isVerified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </span>
                      )}
                    </div>
                    <h3 className="font-black text-base text-white mt-1.5">{o.fullName}</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      o.isAvailable ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {o.isAvailable ? 'Available' : 'Busy'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(o.sports || []).map((sp: string) => (
                    <span key={sp} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300">
                      {sp}
                    </span>
                  ))}
                </div>

                {o.certification && (
                  <div className="text-xs text-amber-300 font-bold flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" /> {o.certification}
                  </div>
                )}

                {o.bio && <p className="text-xs text-slate-400 line-clamp-2">{o.bio}</p>}

                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" /> {o.city} • {o.experienceYears}y exp
                  </span>
                  {o.contactPhone && (
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <Phone className="w-3 h-3" /> {o.contactPhone}
                    </span>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/officials/${o.id}/verify`, { isVerified: !o.isVerified });
                      toast.success(`Official ${!o.isVerified ? 'verified' : 'unverified'}.`);
                      loadOfficials();
                    }}
                    className="w-full py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-black text-emerald-300 flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {o.isVerified ? 'Revoke Verification' : 'Approve & Verify Official'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={showProfileModal} onClose={() => setShowProfileModal(false)} title="My Official & Umpire Profile">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Primary Role *</label>
              <select
                value={form.primaryRole}
                onChange={(e) => setForm({ ...form, primaryRole: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="UMPIRE">Umpire</option>
                <option value="REFEREE">Referee</option>
                <option value="MATCH_REFEREE">Match Referee</option>
                <option value="SCORER">Official Scorer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">Officiating Sports</label>
            <div className="flex flex-wrap gap-1.5">
              {SCORING_SPORTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSport(s)}
                  className={`px-2.5 py-1 rounded-lg font-bold border text-xs ${
                    form.sports.includes(s)
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Years Experience</label>
              <input
                type="number"
                min={0}
                max={60}
                value={form.experienceYears}
                onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Certification / Panel Level</label>
              <input
                type="text"
                placeholder="e.g. BCCI Level-1 / AIFF Cat-2"
                value={form.certification}
                onChange={(e) => setForm({ ...form, certification: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Contact Phone</label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Brief officiating bio & notable leagues..."
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
          >
            {saving ? 'Saving Official Profile...' : 'Save Official Profile'}
          </button>
        </form>
      </Modal>
    </div>
  );
};
