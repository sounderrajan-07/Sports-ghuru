import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { DEFAULT_SPORTS, PLAYER_REGIONS, PROFILE_THEMES } from '@sports-ghuru/shared';
import { getProfileTheme } from '../../components/athletes/AthleteTradingCard.js';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';
import { CourseManagerPanel } from '../../components/courses/CourseManagerPanel.js';
import { CoachToolsProPanel } from '../../components/coaches/CoachToolsProPanel.js';
import {
  Award,
  CheckCircle2,
  Lock,
  MapPin,
  Palette,
  QrCode,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
  ExternalLink,
} from 'lucide-react';

const COACH_CRESTS = [
  { id: 'tactical', label: 'Tactical Mastermind', emoji: '🎯', badge: 'Strategist' },
  { id: 'mentor', label: 'Pitch & Court Mentor', emoji: '🏅', badge: 'Head Coach' },
  { id: 'biomech', label: 'Performance Lab', emoji: '⚡', badge: 'Biomechanics' },
  { id: 'national', label: 'National Specialist', emoji: '🏆', badge: 'Elite Coach' },
];

export const CoachPortalPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [coachData, setCoachData] = useState<any | null>(null);
  const [mentoredAthletes, setMentoredAthletes] = useState<any[]>([]);
  const [coachTheme, setCoachTheme] = useState<string>('BLUE_TIGERS');
  const [coachCrest, setCoachCrest] = useState<string>('tactical');
  const [showQrPass, setShowQrPass] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'athletes' | 'plans' | 'courses' | 'assessments' | 'bookings' | 'pro-tools'>(
    searchParams.get('tab') === 'courses' ? 'courses' : 'profile'
  );

  // Coach OS operational state
  const [osOverview, setOsOverview] = useState<any | null>(null);
  const [athleteLinks, setAthleteLinks] = useState<any[]>([]);
  const [trainingPlans, setTrainingPlans] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);

  const [inviteCode, setInviteCode] = useState('');
  const [inviteGoal, setInviteGoal] = useState('');
  const [planForm, setPlanForm] = useState({ title: '', sport: 'Cricket', objective: '', level: 'Intermediate', durationWeeks: 4, drillsText: 'Warmup 15m\nSkill Drills 30m\nMatch Simulation 25m' });
  const [assignForm, setAssignForm] = useState({ planId: '', athleteProfileId: '', dueDate: '2026-12-31' });
  const [assessForm, setAssessForm] = useState({ athleteProfileId: '', sport: 'Cricket', assessmentTitle: 'Monthly Fitness & Skill Benchmark', metricName: 'Speed / Accuracy', metricValue: '85', metricUnit: '%', observations: '' });
  const [bookingForm, setBookingForm] = useState({ clientName: '', clientPhone: '', sessionDate: new Date().toISOString().slice(0, 10), sessionTime: '05:00 PM', mode: '1-on-1 Personal', feeInr: 600 });

  const [form, setForm] = useState({
    fullName: '',
    sport: 'Cricket',
    specialisation: 'Head Coach & Technical Mentor',
    experienceYears: 5,
    qualificationsText: 'NIS Certified, BCCI Level 1',
    city: 'Chennai',
    locality: PLAYER_REGIONS[0] as string,
    contactPhone: '',
    contactEmail: '',
    bio: '',
    hourlyRateInr: 600,
    photoUrl: '',
  });

  const loadCoach = async () => {
    setLoading(true);
    try {
      const [res, ovRes, linksRes, plansRes, assRes, bookRes] = await Promise.all([
        api.get('/coaches/me'),
        api.get('/coach-os/overview'),
        api.get('/coach-os/athletes'),
        api.get('/coach-os/training-plans'),
        api.get('/coach-os/assessments'),
        api.get('/coach-os/bookings'),
      ]);
      if (ovRes.data.success) setOsOverview(ovRes.data.data);
      if (linksRes.data.success) setAthleteLinks(linksRes.data.data || []);
      if (plansRes.data.success) setTrainingPlans(plansRes.data.data || []);
      if (assRes.data.success) setAssessments(assRes.data.data || []);
      if (bookRes.data.success) setBookings(bookRes.data.data || []);
      if (res.data.success) {
        const c = res.data.data.coach;
        setCoachData(c);
        setMentoredAthletes(res.data.data.mentoredAthletes || []);
        if (c) {
          setForm({
            fullName: c.fullName || '',
            sport: c.sport || 'Cricket',
            specialisation: c.specialisation || '',
            experienceYears: c.experienceYears ?? 3,
            qualificationsText: Array.isArray(c.qualifications) ? c.qualifications.join(', ') : '',
            city: c.city || 'Chennai',
            locality: c.locality || PLAYER_REGIONS[0],
            contactPhone: c.contactPhone || '',
            contactEmail: c.contactEmail || '',
            bio: c.bio || '',
            hourlyRateInr: c.hourlyRateInr ?? 500,
            photoUrl: c.photoUrl || '',
          });
        }
      }
    } catch (err) {
      console.error('Failed to load coach portal', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) loadCoach();
    else setLoading(false);
  }, [isAuthenticated]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 360;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
        setForm((prev) => ({ ...prev, photoUrl: canvas.toDataURL('image/jpeg', 0.82) }));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const qualifications = form.qualificationsText
        .split(',')
        .map((q) => q.trim())
        .filter(Boolean);
      await api.post('/coaches/me', { ...form, qualifications });
      setMessage('Coach profile & credential card updated!');
      await loadCoach();
    } catch (err: any) {
      setMessage(err.response?.data?.error?.message || 'Failed to save coach profile');
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-blue-400 mb-3" />
        <h2 className="text-2xl font-black text-white">Sports Coach Studio</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md">
          Log in as a Sports Coach to manage your verified credentials, hourly rates, and mentored athletes.
        </p>
        <Link to="/login" className="mt-5 px-6 py-2.5 bg-blue-600 text-white font-black rounded-xl text-xs">
          Log In
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Loading Coach Studio...</div>;
  }

  const quals = form.qualificationsText.split(',').map((s) => s.trim()).filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-black text-blue-400 uppercase tracking-widest">COACH STUDIO • MENTOR OS</span>
            <h1 className="text-3xl font-black text-white mt-1">My Coach Profile & Roster</h1>
          </div>
          <div className="flex items-center gap-2 self-start">
            <button
              type="button"
              onClick={() => setShowQrPass(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 border border-slate-700 hover:border-emerald-500 text-emerald-300 font-bold text-xs rounded-xl"
            >
              <QrCode className="w-4 h-4" /> QR Credential Pass
            </button>
            <Link
              to="/coaches"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 border border-slate-700 hover:border-blue-500 text-white font-bold text-xs rounded-xl"
            >
              <ExternalLink className="w-4 h-4 text-blue-400" /> View Public Coaches Directory
            </Link>
          </div>
        </div>

        {message && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {message}
          </div>
        )}

        {/* Coach OS Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto no-scrollbar">
          {[
            { id: 'profile', label: 'Credential Card & Profile' },
            { id: 'athletes', label: `Athletes & Invites (${athleteLinks.length})` },
            { id: 'plans', label: `Training Plans (${trainingPlans.length})` },
            { id: 'courses', label: 'Published Courses' },
            { id: 'pro-tools', label: 'Squad, Scouting & CRM' },
            { id: 'assessments', label: `Assessments (${assessments.length})` },
            { id: 'bookings', label: `Sessions & Earnings (${bookings.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 transition-all ${
                activeTab === t.id ? 'bg-blue-600 text-white shadow' : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: COACH PROFILE EDITOR */}
          <form onSubmit={handleSave} className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 text-xs">
            <h2 className="font-black text-white text-base flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-400" /> Coach Identity & Credentials
            </h2>

            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
              {form.photoUrl ? (
                <img src={form.photoUrl} alt={form.fullName} className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-500" loading="lazy" decoding="async" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-400">
                  <Award className="w-7 h-7" />
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-bold flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> {form.photoUrl ? 'Change Photo' : 'Upload Coach Photo'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {form.photoUrl && (
                  <button type="button" onClick={() => setForm({ ...form, photoUrl: '' })} className="p-2 rounded-xl bg-rose-500/20 text-rose-300">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Primary Sport *</label>
                <select
                  value={form.sport}
                  onChange={(e) => setForm({ ...form, sport: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                >
                  {DEFAULT_SPORTS.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Specialisation *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fast Bowling Biomechanics, Junior Footwork"
                  value={form.specialisation}
                  onChange={(e) => setForm({ ...form, specialisation: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Experience (Years)</label>
                <input
                  type="number"
                  min={0}
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Hourly Session Rate (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.hourlyRateInr}
                  onChange={(e) => setForm({ ...form, hourlyRateInr: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Region / Locality</label>
                <select
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                >
                  {PLAYER_REGIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">City</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Contact Email</label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Certifications & Qualifications (comma-separated)</label>
                <input
                  type="text"
                  value={form.qualificationsText}
                  onChange={(e) => setForm({ ...form, qualificationsText: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Coaching Philosophy / Bio</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1.5">Coach Crest Avatar</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COACH_CRESTS.map((cr) => (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => setCoachCrest(cr.id)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        coachCrest === cr.id
                          ? 'bg-blue-500/20 border-blue-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="text-lg">{cr.emoji}</div>
                      <div className="text-xs font-bold truncate">{cr.label}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-1.5">
                  <Palette className="w-3.5 h-3.5 text-cyan-400" /> Credential Card Theme
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PROFILE_THEMES.map((t) => {
                    const active = coachTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCoachTheme(t.id)}
                        style={{
                          background: t.swatchCss,
                          borderColor: active ? '#ffffff' : `${t.borderHex}90`,
                        }}
                        className={`p-2 rounded-xl border-2 text-left transition-all ${active ? 'scale-[1.03]' : 'opacity-80'}`}
                      >
                        <div className="text-xs font-black text-white drop-shadow leading-tight">{t.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Coach Profile'}
            </button>
          </form>

          {/* RIGHT: LIVE COACH CREDENTIAL CARD & MENTORED ATHLETES */}
          <div className="lg:col-span-5 space-y-5">
            {(() => {
              const activeTheme = getProfileTheme(coachTheme);
              const activeCrest = COACH_CRESTS.find((c) => c.id === coachCrest) || COACH_CRESTS[0];
              return (
                <div
                  style={{
                    background: activeTheme.cardCss,
                    borderColor: activeTheme.borderHex,
                    boxShadow: `0 20px 50px -12px ${activeTheme.borderHex}40`,
                  }}
                  className="rounded-3xl border-2 p-6 text-white shadow-2xl space-y-4 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="px-2.5 py-0.5 rounded-full border text-xs font-black uppercase flex items-center gap-1"
                      style={{
                        backgroundColor: `${activeTheme.borderHex}25`,
                        borderColor: `${activeTheme.borderHex}80`,
                        color: activeTheme.accentHex,
                      }}
                    >
                      <Sparkles className="w-3 h-3" /> {activeCrest.badge}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                        coachData?.isVerified
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                      }`}
                    >
                      {coachData?.isVerified ? '✓ Admin Verified' : 'Pending Admin Verification'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    {form.photoUrl ? (
                      <img
                        src={form.photoUrl}
                        alt={form.fullName}
                        style={{ borderColor: activeTheme.borderHex }}
                        className="w-20 h-20 rounded-2xl object-cover border-2" loading="lazy" decoding="async" />
                    ) : (
                      <div
                        style={{ borderColor: activeTheme.borderHex }}
                        className="w-20 h-20 rounded-2xl bg-black/35 border-2 flex flex-col items-center justify-center"
                      >
                        <span className="text-2xl">{activeCrest.emoji}</span>
                        <span className="text-xs font-bold uppercase text-slate-300 mt-0.5">{activeCrest.badge}</span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-xl font-black truncate">{form.fullName || 'Coach Name'}</h3>
                      <p className="text-xs font-bold" style={{ color: activeTheme.accentHex }}>
                        {form.sport} • {form.experienceYears} yrs exp
                      </p>
                      <p className="text-xs text-slate-300 flex items-center gap-1 mt-1">
                        <MapPin className="w-3 h-3" /> {form.locality}, {form.city}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-200">{form.specialisation}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {quals.map((q) => (
                      <span key={q} className="px-2.5 py-0.5 rounded-full bg-black/30 border border-white/15 text-xs font-bold text-cyan-200">
                        {q}
                      </span>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Session Rate</span>
                    <span className="text-lg font-black text-emerald-300">₹{form.hourlyRateInr}/hr</span>
                  </div>
                </div>
              );
            })()}

            <VerificationPassModal
              isOpen={showQrPass}
              onClose={() => setShowQrPass(false)}
              passType="ATHLETE"
              title={form.fullName || 'Sports Coach'}
              subtitle={`${form.sport} • ${form.specialisation}`}
              codeValue={coachData?.id ? `SG-COACH-${coachData.id.slice(0, 8).toUpperCase()}` : form.contactPhone || 'SG-COACH'}
              badgeText={coachData?.isVerified ? 'VERIFIED COACH' : 'COACH PASS'}
            />

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" /> Mentored Athletes ({mentoredAthletes.length})
              </h3>
              {mentoredAthletes.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Athletes who enter &ldquo;{form.fullName || 'your name'}&rdquo; as their Coach/Academy will appear here.
                </p>
              ) : (
                <div className="space-y-2">
                  {mentoredAthletes.map((a) => (
                    <Link
                      key={a.id}
                      to={`/athletes/${a.shareSlug}`}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/40 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{a.displayName}</div>
                        <div className="text-xs text-slate-400">{a.playerRegion || a.city} • #{a.jerseyNumber || '07'}</div>
                      </div>
                      {a.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-400" />}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* TAB: ATHLETES & INVITATIONS */}
        {activeTab === 'athletes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setMessage('');
                try {
                  await api.post('/coach-os/invitations', { athleteCodeOrSlug: inviteCode, goalsSummary: inviteGoal });
                  setMessage('Coach invitation sent! Athlete must accept before you can assign plans.');
                  setInviteCode('');
                  setInviteGoal('');
                  loadCoach();
                } catch (err: any) {
                  setMessage(err.response?.data?.error?.message || 'Failed to invite athlete');
                }
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Invite Athlete to Coach OS</h3>
              <p className="text-slate-400">Enter Athlete ID (e.g. SG-ATH-1006) or share slug. Athlete/Guardian must accept access.</p>
              <input type="text" required placeholder="Athlete ID or Slug *" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <input type="text" placeholder="Training Goal Summary" value={inviteGoal} onChange={(e) => setInviteGoal(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-black rounded-xl">Send Invitation</button>
            </form>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black text-white">Connected &amp; Pending Athletes ({athleteLinks.length})</h3>
              {athleteLinks.length === 0 ? (
                <p className="text-slate-400">No athlete invitations sent yet.</p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {athleteLinks.map((lk) => (
                    <div key={lk.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-white">{lk.athlete?.displayName || lk.athleteProfileId}</div>
                        <div className="text-xs text-slate-400">{lk.athlete?.athleteCode} • {lk.goalsSummary || 'General Coaching'}</div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${lk.status === 'ACCEPTED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                        {lk.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: TRAINING PLANS */}
        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const drills = planForm.drillsText.split('\n').map((d) => d.trim()).filter(Boolean).map((name) => ({ name, intensity: 'Medium' }));
                await api.post('/coach-os/training-plans', { ...planForm, drills, isTemplate: true });
                setMessage('Training plan created!');
                setPlanForm({ ...planForm, title: '', objective: '' });
                loadCoach();
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Create Reusable Training Plan</h3>
              <input type="text" required placeholder="Plan Title (e.g. Powerplay Batting 4-Week)" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="Sport" value={planForm.sport} onChange={(e) => setPlanForm({ ...planForm, sport: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="number" min={1} placeholder="Weeks" value={planForm.durationWeeks} onChange={(e) => setPlanForm({ ...planForm, durationWeeks: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
              <input type="text" required placeholder="Objective" value={planForm.objective} onChange={(e) => setPlanForm({ ...planForm, objective: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <textarea rows={3} placeholder="Drills (one per line)" value={planForm.drillsText} onChange={(e) => setPlanForm({ ...planForm, drillsText: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-black rounded-xl">Save Training Plan</button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api.post(`/coach-os/training-plans/${assignForm.planId}/assign`, {
                      athleteProfileId: assignForm.athleteProfileId,
                      dueDate: assignForm.dueDate,
                    });
                    setMessage('Training plan assigned to athlete!');
                  } catch (err: any) {
                    setMessage(err.response?.data?.error?.message || 'Could not assign plan');
                  }
                }}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <h3 className="text-sm font-black text-white">Assign Plan to Accepted Athlete</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select required value={assignForm.planId} onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                    <option value="">Select Plan</option>
                    {trainingPlans.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                  <select required value={assignForm.athleteProfileId} onChange={(e) => setAssignForm({ ...assignForm, athleteProfileId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                    <option value="">Accepted Athlete</option>
                    {athleteLinks.filter((l) => l.status === 'ACCEPTED').map((l) => (
                      <option key={l.athleteProfileId} value={l.athleteProfileId}>{l.athlete?.displayName || l.athleteProfileId}</option>
                    ))}
                  </select>
                  <button type="submit" className="py-2 bg-emerald-500 text-slate-950 font-black rounded-xl">Assign Plan</button>
                </div>
              </form>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-black text-white">Plan Library ({trainingPlans.length})</h3>
                {trainingPlans.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-white">{p.title} • <span className="text-blue-400">{p.sport}</span> ({p.durationWeeks} wks)</div>
                    <div className="text-xs text-slate-400 mt-0.5">{p.objective}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: ASSESSMENTS */}
        {activeTab === 'assessments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.post('/coach-os/assessments', {
                    athleteProfileId: assessForm.athleteProfileId,
                    sport: assessForm.sport,
                    assessmentTitle: assessForm.assessmentTitle,
                    metrics: [{ metric: assessForm.metricName, value: assessForm.metricValue, unit: assessForm.metricUnit }],
                    observations: assessForm.observations,
                  });
                  setMessage('Historical assessment recorded!');
                  loadCoach();
                } catch (err: any) {
                  setMessage(err.response?.data?.error?.message || 'Failed to record assessment');
                }
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Record Athlete Assessment</h3>
              <select required value={assessForm.athleteProfileId} onChange={(e) => setAssessForm({ ...assessForm, athleteProfileId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                <option value="">Select Accepted Athlete *</option>
                {athleteLinks.filter((l) => l.status === 'ACCEPTED').map((l) => (
                  <option key={l.athleteProfileId} value={l.athleteProfileId}>{l.athlete?.displayName || l.athleteProfileId}</option>
                ))}
              </select>
              <input type="text" required placeholder="Assessment Title" value={assessForm.assessmentTitle} onChange={(e) => setAssessForm({ ...assessForm, assessmentTitle: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-3 gap-2">
                <input type="text" placeholder="Metric" value={assessForm.metricName} onChange={(e) => setAssessForm({ ...assessForm, metricName: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="text" placeholder="Value" value={assessForm.metricValue} onChange={(e) => setAssessForm({ ...assessForm, metricValue: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="text" placeholder="Unit" value={assessForm.metricUnit} onChange={(e) => setAssessForm({ ...assessForm, metricUnit: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
              <textarea rows={2} placeholder="Observations" value={assessForm.observations} onChange={(e) => setAssessForm({ ...assessForm, observations: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <button type="submit" className="w-full py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">Save Assessment</button>
            </form>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
              <h3 className="text-sm font-black text-white">Historical Assessments ({assessments.length})</h3>
              {assessments.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">{a.assessmentTitle} ({a.sport})</div>
                    <div className="text-xs text-slate-400">{a.observations || 'No notes'} • {a.assessedAt}</div>
                  </div>
                  <div className="text-emerald-300 font-black">
                    {(a.metrics || []).map((m: any) => `${m.metric}: ${m.value}${m.unit || ''}`).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: SESSIONS & EARNINGS */}
        {activeTab === 'bookings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/coach-os/bookings', bookingForm);
                setMessage('Session booked!');
                setBookingForm({ ...bookingForm, clientName: '', clientPhone: '' });
                loadCoach();
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Schedule Coaching Session</h3>
              <input type="text" required placeholder="Athlete / Client Name *" value={bookingForm.clientName} onChange={(e) => setBookingForm({ ...bookingForm, clientName: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={bookingForm.sessionDate} onChange={(e) => setBookingForm({ ...bookingForm, sessionDate: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="text" required value={bookingForm.sessionTime} onChange={(e) => setBookingForm({ ...bookingForm, sessionTime: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="number" value={bookingForm.feeInr} onChange={(e) => setBookingForm({ ...bookingForm, feeInr: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <select value={bookingForm.mode} onChange={(e) => setBookingForm({ ...bookingForm, mode: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                  <option value="1-on-1 Personal">1-on-1 Personal</option>
                  <option value="Small Group">Small Group</option>
                  <option value="Video Review">Video Review</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-black rounded-xl">Confirm Session</button>
              {osOverview && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">Completed Earnings</span>
                  <span className="text-base font-black text-emerald-400">₹{osOverview.totalEarningsInr}</span>
                </div>
              )}
            </form>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
              <h3 className="text-sm font-black text-white">Sessions Calendar ({bookings.length})</h3>
              {bookings.map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{b.clientName} • {b.mode}</div>
                    <div className="text-xs text-slate-400">{b.sessionDate} at {b.sessionTime} • ₹{b.feeInr}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-bold text-xs">{b.status}</span>
                    {b.status === 'CONFIRMED' && (
                      <button
                        onClick={async () => {
                          await api.patch(`/coach-os/bookings/${b.id}/status`, { status: 'COMPLETED' });
                          loadCoach();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: PUBLISHED TRAINING COURSES */}
        {activeTab === 'courses' && (
          <CourseManagerPanel
            coachProfileId={coachData?.id}
            defaultSport={coachData?.sport || 'Cricket'}
            portalLabel={coachData?.fullName || 'Coach Course Builder'}
          />
        )}

        {/* TAB: SQUAD SUGGESTION, SCOUTING, PARENT REPORT & TRIAL CRM */}
        {activeTab === 'pro-tools' && (
          <CoachToolsProPanel athleteLinks={athleteLinks} />
        )}
      </div>
    </div>
  );
};
