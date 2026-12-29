import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  Activity,
  Plus,
  Share2,
  ShieldCheck,
  Trophy,
  Save,
  Lock,
  CheckCircle2,
  Target,
  Clock,
  Image as ImageIcon,
  Award,
  User,
  Phone,
  Mail,
  MapPin,
  Palette,
  Sparkles,
  Upload,
  Printer,
  ChevronLeft,
  ChevronRight,
  Flame,
  X,
  QrCode,
  Copy,
} from 'lucide-react';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';
import {
  SCORING_SPORTS,
  DEFAULT_SPORTS,
  PLAYER_REGIONS,
  PROFILE_THEMES,
} from '@sports-ghuru/shared';
import { AthleteTradingCard } from '../../components/athletes/AthleteTradingCard.js';
import { STAR_AVATARS, findStarAvatar } from '../../lib/starAvatars.js';
import { ChooseYourIconModal } from '../../components/animation/ChooseYourIconModal.js';
import { AthleteMilestoneAndBioPanel } from '../../components/athletes/AthleteMilestoneAndBioPanel.js';
import { PathwayReportCard } from '../../components/athletes/PathwayReportCard.js';
import { TrustBadge } from '../../components/common/TrustBadge.js';
import {
  AthleteSectionId,
  AthleteUniverseSectionView,
  StatsProvenanceBadge,
} from '../../components/athletes/AthleteUniverseSections.js';

export const AthleteDashboardPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'career' | 'media' | 'growth' | 'ecosystem'>('profile');
  const [ecoSection, setEcoSection] = useState<AthleteSectionId>('statistics');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(
    searchParams.get('step') === 'avatar' ? 2 : 1
  );
  const [avatarFilterMode, setAvatarFilterMode] = useState<'matched' | 'all'>('matched');
  const [showFullIconGallery, setShowFullIconGallery] = useState(false);
  const [customSportInput, setCustomSportInput] = useState('');
  const [showQrPass, setShowQrPass] = useState(false);
  const [verificationReason, setVerificationReason] = useState('');

  const [profileForm, setProfileForm] = useState({
    displayName: '',
    contactPhone: '',
    contactEmail: '',
    playerRegion: PLAYER_REGIONS[0] as string,
    ageCategory: 'Open',
    gender: 'Male',
    city: 'Chennai',
    locality: '',
    bio: '',
    coachName: '',
    careerStatus: 'ACTIVE',
    photoUrl: '',
    avatarPreset: 'dhoni-7',
    profileTheme: 'EMERALD_STRIKER',
    jerseyNumber: '07',
    interestedSports: ['Cricket'] as string[],
    dominantSide: 'Right-Handed',
    fitnessLevel: 'Competitive',
    playingMotto: '',
    isMinor: false,
    isPublic: true,
  });

  const [sportForm, setSportForm] = useState({
    sport: 'Cricket',
    playingRole: 'All-Rounder',
    battingStyle: 'Right-Hand Bat',
    bowlingStyle: 'Right-Arm Medium',
    preferredFoot: '',
    playingHand: '',
    experienceYears: 2,
    achievementsText: '',
  });

  const [careerForm, setCareerForm] = useState({
    eventType: 'COMPETITION',
    title: '',
    organization: '',
    sport: 'Cricket',
    dateRange: '2026',
    description: '',
  });

  const [achForm, setAchForm] = useState({
    title: '',
    event: '',
    sport: 'Cricket',
    date: '2026',
    category: 'COMPETITION',
    tier: 'GOLD',
  });

  const [mediaForm, setMediaForm] = useState({
    title: '',
    url: '',
    momentType: 'HIGHLIGHT',
    sport: 'Cricket',
    competitionTag: '',
    rightsConfirmed: false,
  });

  const [goalForm, setGoalForm] = useState({
    title: '',
    sport: 'Cricket',
    targetValue: '',
    targetDate: '2026-12-31',
    reflectionNotes: '',
  });
  const [coachInvites, setCoachInvites] = useState<any[]>([]);
  const [assignedPlans, setAssignedPlans] = useState<any[]>([]);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const [res, invRes, assRes] = await Promise.all([
        api.get('/athletes/me/dashboard'),
        api.get('/coach-os/my-invitations').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/coach-os/assignments').catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (invRes.data?.success) setCoachInvites(invRes.data.data || []);
      if (assRes.data?.success) setAssignedPlans(assRes.data.data || []);
      if (res.data.success) {
        setDashboard(res.data.data);
        const p = res.data.data?.profile;
        if (p) {
          setProfileForm({
            displayName: p.displayName || '',
            contactPhone: p.contactPhone || '',
            contactEmail: p.contactEmail || '',
            playerRegion: p.playerRegion || PLAYER_REGIONS[0],
            ageCategory: p.ageCategory || 'Open',
            gender: p.gender || 'Male',
            city: p.city || 'Chennai',
            locality: p.locality || '',
            bio: p.bio || '',
            coachName: p.coachName || '',
            careerStatus: p.careerStatus || 'ACTIVE',
            photoUrl: p.photoUrl || '',
            avatarPreset: p.avatarPreset || 'dhoni-7',
            profileTheme: p.profileTheme || 'EMERALD_STRIKER',
            jerseyNumber: p.jerseyNumber != null ? String(p.jerseyNumber) : '',
            interestedSports: Array.isArray(p.interestedSports) ? p.interestedSports : [],
            dominantSide: p.dominantSide || 'Right-Handed',
            fitnessLevel: p.fitnessLevel || 'Competitive',
            playingMotto: p.playingMotto || '',
            isMinor: Boolean(p.isMinor),
            isPublic: Boolean(p.isPublic),
          });
        }
      }
    } catch (err) {
      console.error('Failed to load athlete dashboard', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) fetchDashboard();
    else setLoading(false);
  }, [isAuthenticated]);

  const handleAction = async (fn: () => Promise<any>, successMsg: string) => {
    setSaving(true);
    setMessage('');
    try {
      await fn();
      setMessage(successMsg);
      await fetchDashboard();
    } catch (err: any) {
      setMessage(err.response?.data?.error?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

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
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        setProfileForm((prev) => ({ ...prev, photoUrl: dataUrl }));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const toggleInterestedSport = (sport: string) => {
    setProfileForm((prev) => {
      const exists = prev.interestedSports.includes(sport);
      return {
        ...prev,
        interestedSports: exists
          ? prev.interestedSports.filter((s) => s !== sport)
          : [...prev.interestedSports, sport],
      };
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-emerald-400 mb-3" />
        <h2 className="text-2xl font-black text-white">Athlete Universe Dashboard</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md">
          Log in to manage your multi-sport identity, career timeline, achievement vault, media moments, and private growth goals.
        </p>
        <div className="mt-6 flex gap-3">
          <Link to="/login" className="px-6 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs">
            Log In
          </Link>
          <Link to="/register" className="px-6 py-2.5 bg-slate-800 text-white font-bold rounded-xl text-xs border border-slate-700">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Loading Athlete Universe dashboard...</div>;
  }

  const profile = dashboard?.profile;
  const completeness = dashboard?.completeness;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">ATHLETE UNIVERSE • PLAYER OS</span>
            <h1 className="text-3xl font-black text-white mt-1">My Athlete Dashboard</h1>
          </div>
          {profile && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowQrPass(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 font-bold text-xs rounded-xl"
              >
                <QrCode className="w-4 h-4" /> QR Player Pass
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}/athletes/${profile.shareSlug}`);
                  setMessage('Public athlete link copied to clipboard!');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs rounded-xl"
              >
                <Copy className="w-4 h-4" /> Copy Link
              </button>
              <Link
                to={`/athletes/${profile.shareSlug}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl"
              >
                <Share2 className="w-4 h-4" /> Preview Public Profile
              </Link>
            </div>
          )}
        </div>

        {/* Profile Completeness Bar */}
        {completeness && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-white">
                Profile Completeness: <span className="text-emerald-400">{completeness.score}%</span> ({completeness.completed}/{completeness.total})
              </span>
              {completeness.nextActions?.length > 0 && (
                <span className="text-xs text-amber-300 font-semibold">
                  Next: {completeness.nextActions[0]}
                </span>
              )}
            </div>
            <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all" style={{ width: `${completeness.score}%` }} />
            </div>
          </div>
        )}

        {message && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {message}
          </div>
        )}

        {/* Dashboard Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 border-b border-slate-800">
          {[
            { id: 'profile', label: 'Identity & Sports', icon: ShieldCheck },
            { id: 'ecosystem', label: 'Match Stats, Teams & Training', icon: Activity },
            { id: 'career', label: 'Career & Achievements', icon: Award },
            { id: 'media', label: 'Media Studio', icon: ImageIcon },
            { id: 'growth', label: 'Growth Hub (Private)', icon: Target },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === t.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: 4-STEP ATHLETE PROFILE WIZARD + LIVE TRADING CARD */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: 4-Step Guided Profile Creation & Management Wizard */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(() => api.post('/athletes/me', profileForm), 'Athlete profile saved & trading card updated!');
              }}
              className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 space-y-6 text-xs shadow-xl min-w-0"
            >
              {/* Stepper Header */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-black text-white text-base sm:text-lg flex items-center gap-2 min-w-0">
                    <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span className="truncate">Sports Person Profile Studio</span>
                  </h2>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                    Step {wizardStep} of 4
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { step: 1, label: 'Identity & Contact', icon: User },
                    { step: 2, label: 'Avatar & Theme', icon: Palette },
                    { step: 3, label: 'Sports & DNA', icon: Trophy },
                    { step: 4, label: 'Privacy & Publish', icon: ShieldCheck },
                  ].map((s) => {
                    const StepIcon = s.icon;
                    const isActive = wizardStep === s.step;
                    const isDone = wizardStep > s.step;
                    return (
                      <button
                        key={s.step}
                        type="button"
                        onClick={() => setWizardStep(s.step as 1 | 2 | 3 | 4)}
                        className={`min-w-0 w-full min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl font-bold border transition-all overflow-hidden ${
                          isActive
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                            : isDone
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <StepIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-full text-xs">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 1: IDENTITY, CONTACT & PLAYER REGION */}
              {wizardStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-300 mb-1">Full / Display Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Arjun Ramanathan"
                        value={profileForm.displayName}
                        onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-1">
                        <Phone className="w-3.5 h-3.5 text-emerald-400" /> Contact Number (Private)
                      </label>
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={profileForm.contactPhone}
                        onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-1">
                        <Mail className="w-3.5 h-3.5 text-emerald-400" /> Contact Email (Private)
                      </label>
                      <input
                        type="email"
                        placeholder="athlete@example.com"
                        value={profileForm.contactEmail}
                        onChange={(e) => setProfileForm({ ...profileForm, contactEmail: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-1">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Player Region *
                      </label>
                      <select
                        value={profileForm.playerRegion}
                        onChange={(e) => setProfileForm({ ...profileForm, playerRegion: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      >
                        {PLAYER_REGIONS.map((region) => (
                          <option key={region} value={region}>
                            {region}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">City</label>
                      <input
                        type="text"
                        placeholder="Chennai"
                        value={profileForm.city}
                        onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Locality / Neighborhood</label>
                      <input
                        type="text"
                        placeholder="e.g. Adyar, Velachery, Anna Nagar"
                        value={profileForm.locality}
                        onChange={(e) => setProfileForm({ ...profileForm, locality: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Age Category</label>
                      <select
                        value={profileForm.ageCategory}
                        onChange={(e) => setProfileForm({ ...profileForm, ageCategory: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                      >
                        <option value="U-14">U-14 Junior</option>
                        <option value="U-16">U-16 Cadet</option>
                        <option value="U-19">U-19 Youth</option>
                        <option value="U-23">U-23 Emerging</option>
                        <option value="Open">Open / Senior</option>
                        <option value="Masters 35+">Masters 35+</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Gender</label>
                      <select
                        value={profileForm.gender}
                        onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other / Prefer not to say</option>
                      </select>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Your phone number and email are kept strictly private and are never exposed on your public athlete card.
                  </p>
                </div>
              )}

              {/* STEP 2: PHOTO, LEGEND AVATAR PICKER & PROFILE THEME */}
              {wizardStep === 2 && (
                <div className="space-y-5">
                  {/* Photo Upload + Jersey # */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-300 mb-1.5">Upload Profile Photo (or use Legend Avatar below)</label>
                      <div className="flex items-center gap-2">
                        <label className="flex-1 cursor-pointer bg-slate-950 hover:bg-slate-800 border border-dashed border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-300 flex items-center justify-center gap-2 font-bold transition-colors">
                          <Upload className="w-4 h-4 text-emerald-400" />
                          <span>{profileForm.photoUrl ? 'Change Photo' : 'Upload Photo from Device'}</span>
                          <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                        </label>
                        {profileForm.photoUrl && (
                          <button
                            type="button"
                            onClick={() => setProfileForm({ ...profileForm, photoUrl: '' })}
                            className="px-3 py-2.5 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold hover:bg-rose-500/25"
                            title="Use Legend Avatar instead"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1.5">Jersey Number</label>
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="07"
                        value={profileForm.jerseyNumber}
                        onChange={(e) => setProfileForm({ ...profileForm, jerseyNumber: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white font-black text-center text-base focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  {/* Photo URL optional fallback */}
                  <div>
                    <label className="block font-bold text-slate-400 mb-1 text-xs">Or paste an Image URL</label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={profileForm.photoUrl.startsWith('data:') ? '' : profileForm.photoUrl}
                      onChange={(e) => setProfileForm({ ...profileForm, photoUrl: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs"
                    />
                  </div>

                  {/* 102 Full-3D Star Avatar Studio (replaces legacy 20 flat text presets) */}
                  {(() => {
                    const matchedStars = STAR_AVATARS.filter((s) =>
                      profileForm.interestedSports.some(
                        (sp) =>
                          sp.toLowerCase() === s.sport.toLowerCase() ||
                          s.sport.toLowerCase().includes(sp.toLowerCase())
                      )
                    );
                    const displayedStars =
                      avatarFilterMode === 'matched' && matchedStars.length > 0
                        ? matchedStars
                        : STAR_AVATARS;
                    return (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <label className="font-bold text-slate-200 flex items-center gap-1.5">
                            <Flame className="w-4 h-4 text-amber-400" />
                            3D Star Avatar Studio ({STAR_AVATARS.length} Icons)
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAvatarFilterMode('matched')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                avatarFilterMode === 'matched'
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-slate-950 text-slate-400 border-slate-800'
                              }`}
                            >
                              My Sports ({matchedStars.length || STAR_AVATARS.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setAvatarFilterMode('all')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                avatarFilterMode === 'all'
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                  : 'bg-slate-950 text-slate-400 border-slate-800'
                              }`}
                            >
                              All Sports ({STAR_AVATARS.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowFullIconGallery(true)}
                              className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 hover:bg-cyan-500/30 inline-flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3" /> Full Gallery
                            </button>
                          </div>
                        </div>

                        {profileForm.interestedSports.length > 0 && (
                          <p className="text-xs text-slate-400 mb-2">
                            Showing 3D icons tailored to:{' '}
                            <span className="text-emerald-300 font-semibold">
                              {profileForm.interestedSports.join(', ')}
                            </span>
                          </p>
                        )}

                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1">
                          {displayedStars.map((star) => {
                            const selected =
                              profileForm.avatarPreset === star.id ||
                              profileForm.photoUrl === star.url;
                            return (
                              <button
                                key={star.id}
                                type="button"
                                onClick={() =>
                                  setProfileForm({
                                    ...profileForm,
                                    avatarPreset: star.id,
                                    photoUrl: star.url,
                                    ...(star.jersey ? { jerseyNumber: String(star.jersey) } : {}),
                                  })
                                }
                                className={`relative rounded-2xl p-2 text-center border transition-all flex flex-col items-center gap-1 ${
                                  selected
                                    ? 'border-amber-400 bg-slate-800 ring-2 ring-amber-400/40 scale-[1.02]'
                                    : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                                }`}
                              >
                                <img
                                  src={star.url}
                                  alt={star.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-14 h-14 rounded-full object-cover border-2 shadow bg-slate-900"
                                  style={{ borderColor: selected ? '#facc15' : star.primaryColor || '#10b981' }}
                                />
                                <div className="font-extrabold text-white text-[11px] leading-tight line-clamp-1 w-full">
                                  {star.name}
                                </div>
                                <div className="text-[10px] text-amber-300/90 font-semibold truncate w-full">
                                  {star.sport}{star.jersey ? ` • #${star.jersey}` : ''}
                                </div>
                                {star.provisional && (
                                  <span className="absolute top-1.5 right-1.5 px-1 rounded bg-amber-500 text-slate-950 text-[8px] font-black uppercase">
                                    Prov
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <ChooseYourIconModal
                          open={showFullIconGallery}
                          onClose={() => setShowFullIconGallery(false)}
                          onSelect={(star) => {
                            const found = findStarAvatar(star.id) || star;
                            setProfileForm({
                              ...profileForm,
                              avatarPreset: found.id,
                              photoUrl: found.url,
                              ...(found.jersey ? { jerseyNumber: String(found.jersey) } : {}),
                            });
                            setShowFullIconGallery(false);
                          }}
                        />
                      </div>
                    );
                  })()}

                  {/* Vivid Profile Theme Picker */}
                  <div>
                    <label className="font-bold text-slate-200 flex items-center gap-1.5 mb-2">
                      <Palette className="w-4 h-4 text-cyan-400" />
                      Select Your Card & Profile Theme
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {PROFILE_THEMES.map((theme) => {
                        const selected = profileForm.profileTheme === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => setProfileForm({ ...profileForm, profileTheme: theme.id })}
                            style={{
                              background: theme.swatchCss,
                              borderColor: selected ? '#ffffff' : `${theme.borderHex}90`,
                              boxShadow: selected ? `0 0 18px ${theme.borderHex}80` : undefined,
                            }}
                            className={`rounded-2xl p-2.5 border-2 text-left transition-all ${
                              selected ? 'scale-[1.03]' : 'opacity-80 hover:opacity-100'
                            }`}
                          >
                            <div className="h-4 w-4 rounded-full bg-white/25 border border-white/50 mb-2 flex items-center justify-center">
                              {selected && <div className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                            <div className="font-black text-white text-xs leading-tight drop-shadow">{theme.name}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: SPORTS INTERESTED & PLAYING DNA */}
              {wizardStep === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-bold text-slate-200 mb-2">
                      Sports You Are Interested In (Multi-select)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {Array.from(new Set([...DEFAULT_SPORTS.map((s) => s.name), ...SCORING_SPORTS])).map((sport) => {
                        const active = profileForm.interestedSports.includes(sport);
                        return (
                          <button
                            key={sport}
                            type="button"
                            onClick={() => toggleInterestedSport(sport)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                              active
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {sport}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 mt-2.5">
                      <input
                        type="text"
                        placeholder="Add another sport (e.g. Squash, Boxing)..."
                        value={customSportInput}
                        onChange={(e) => setCustomSportInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && customSportInput.trim()) {
                            e.preventDefault();
                            if (!profileForm.interestedSports.includes(customSportInput.trim())) {
                              toggleInterestedSport(customSportInput.trim());
                            }
                            setCustomSportInput('');
                          }
                        }}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (customSportInput.trim()) {
                            if (!profileForm.interestedSports.includes(customSportInput.trim())) {
                              toggleInterestedSport(customSportInput.trim());
                            }
                            setCustomSportInput('');
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-700"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Dominant Side</label>
                      <select
                        value={profileForm.dominantSide}
                        onChange={(e) => setProfileForm({ ...profileForm, dominantSide: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      >
                        <option value="Right-Handed">Right-Handed / Right-Footed</option>
                        <option value="Left-Handed">Left-Handed / Left-Footed</option>
                        <option value="Ambidextrous">Ambidextrous / Both</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Fitness & Training Level</label>
                      <select
                        value={profileForm.fitnessLevel}
                        onChange={(e) => setProfileForm({ ...profileForm, fitnessLevel: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      >
                        <option value="Beginner / Weekend">Beginner / Weekend</option>
                        <option value="Club Level">Club Level</option>
                        <option value="Competitive">Competitive / District</option>
                        <option value="State / National">State / National</option>
                        <option value="Pro / Elite">Pro / Elite</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Career Status</label>
                      <select
                        value={profileForm.careerStatus}
                        onChange={(e) => setProfileForm({ ...profileForm, careerStatus: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      >
                        <option value="ACTIVE">Active Competitor</option>
                        <option value="DEVELOPING">Developing / Academy</option>
                        <option value="INACTIVE">Recreational / Break</option>
                        <option value="RETIRED">Mentor / Retired</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Coach / Academy Name</label>
                      <input
                        type="text"
                        placeholder="e.g. MRF Pace Foundation"
                        value={profileForm.coachName}
                        onChange={(e) => setProfileForm({ ...profileForm, coachName: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-300 mb-1">Playing Motto / Signature Quote</label>
                      <input
                        type="text"
                        placeholder="e.g. Play bold, finish calm like Dhoni #7"
                        value={profileForm.playingMotto}
                        onChange={(e) => setProfileForm({ ...profileForm, playingMotto: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-300 mb-1">Athlete Bio / Story</label>
                      <textarea
                        rows={3}
                        placeholder="Share your sports journey, strengths, and goals..."
                        value={profileForm.bio}
                        onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: PRIVACY, SUMMARY & PUBLISH */}
              {wizardStep === 4 && (
                <div className="space-y-4">
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <h3 className="font-black text-white text-sm">Privacy & Visibility Controls</h3>
                    <label className="flex items-start gap-3 text-slate-300 cursor-pointer p-2 rounded-xl hover:bg-slate-900">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={profileForm.isMinor}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            isMinor: e.target.checked,
                            isPublic: e.target.checked ? false : profileForm.isPublic,
                          })
                        }
                      />
                      <div>
                        <div className="font-bold text-white">Minor Athlete Protection (Under 18)</div>
                        <div className="text-xs text-slate-400">
                          Keeps your profile private from public discovery by default.
                        </div>
                      </div>
                    </label>

                    {!profileForm.isMinor && (
                      <label className="flex items-start gap-3 text-slate-300 cursor-pointer p-2 rounded-xl hover:bg-slate-900">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={profileForm.isPublic}
                          onChange={(e) => setProfileForm({ ...profileForm, isPublic: e.target.checked })}
                        />
                        <div>
                          <div className="font-bold text-white">Publish to Athlete Universe Directory</div>
                          <div className="text-xs text-slate-400">
                            Lets scouts, academies, and fans view your Trading Card (phone & email always remain hidden).
                          </div>
                        </div>
                      </label>
                    )}
                  </div>

                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-1.5 text-xs">
                    <div className="font-black text-emerald-300">Ready to Save Your Player Pass</div>
                    <p className="text-slate-300">
                      Name: <strong className="text-white">{profileForm.displayName || 'Not set'}</strong> • Region:{' '}
                      <strong className="text-white">{profileForm.playerRegion}</strong> • Sports:{' '}
                      <strong className="text-white">{profileForm.interestedSports.join(', ') || 'None'}</strong>
                    </p>
                  </div>
                </div>
              )}

              {/* Wizard Navigation & Save Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={wizardStep === 1}
                    onClick={() => setWizardStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold disabled:opacity-40 flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> Back
                  </button>
                  {wizardStep < 4 && (
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Athlete Profile'}
                </button>
              </div>
            </form>

            {/* RIGHT: LIVE PLAYER TRADING CARD + SPORT ROLE MANAGER */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-widest text-slate-400">
                    Live Player Card Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-bold text-slate-200"
                  >
                    <Printer className="w-3.5 h-3.5 text-cyan-400" /> Print / Save Pass
                  </button>
                </div>

                <AthleteTradingCard
                  displayName={profileForm.displayName}
                  photoUrl={profileForm.photoUrl}
                  avatarPreset={profileForm.avatarPreset}
                  profileTheme={profileForm.profileTheme}
                  jerseyNumber={profileForm.jerseyNumber}
                  playerRegion={profileForm.playerRegion}
                  city={profileForm.city}
                  locality={profileForm.locality}
                  ageCategory={profileForm.ageCategory}
                  careerStatus={profileForm.careerStatus}
                  dominantSide={profileForm.dominantSide}
                  fitnessLevel={profileForm.fitnessLevel}
                  playingMotto={profileForm.playingMotto}
                  interestedSports={profileForm.interestedSports}
                  primarySport={profile?.sportProfiles?.[0]?.sport || profileForm.interestedSports[0]}
                  primaryRole={profile?.sportProfiles?.[0]?.playingRole}
                  coachName={profileForm.coachName}
                  isVerified={Boolean(profile?.isVerified)}
                  completenessScore={completeness?.score}
                />

                {profile?.id && (
                  <AthleteMilestoneAndBioPanel
                    athleteId={profile.id}
                    athleteCode={profile.athleteCode}
                    onBioApproved={(bioEn) => setProfileForm((prev) => ({ ...prev, bio: bioEn }))}
                  />
                )}

                {/* Official Admin Verification Request */}
                {profile && !profile.identityVerified && (
                  <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-amber-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Official Verification Badge
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {profile.claimStatus || 'UNVERIFIED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Submit your academy, school, or tournament reference so Sports Ghuru Admin can verify your Player Pass.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="e.g. Verified by SDAT / MRF Academy Coach"
                        value={verificationReason}
                        onChange={(e) => setVerificationReason(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          handleAction(
                            () =>
                              api.post('/athletes/me/verification-request', {
                                reason: verificationReason || 'Requesting Official Athlete Pass Verification',
                              }),
                            'Verification request sent to Sports Ghuru Admin!'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black whitespace-nowrap"
                      >
                        Request Verify
                      </button>
                    </div>
                  </div>
                )}

                {profile && (
                  <VerificationPassModal
                    isOpen={showQrPass}
                    onClose={() => setShowQrPass(false)}
                    passType="ATHLETE"
                    title={profileForm.displayName || profile.displayName}
                    subtitle={`${profileForm.playerRegion || profile.city} • Jersey #${profileForm.jerseyNumber || '07'}`}
                    codeValue={profile.athleteCode || profile.shareSlug}
                    badgeText={profile.identityVerified ? 'IDENTITY VERIFIED' : 'ATHLETE PASS'}
                  />
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const achievements = sportForm.achievementsText.split('\n').map((s) => s.trim()).filter(Boolean);
                  handleAction(() => api.post('/athletes/me/sports', { ...sportForm, achievements }), `${sportForm.sport} profile saved!`);
                }}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs"
              >
                <h2 className="font-black text-white text-sm flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-400" /> Add / Update Official Sport Role
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Sport *</label>
                    <select
                      value={sportForm.sport}
                      onChange={(e) => setSportForm({ ...sportForm, sport: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                    >
                      {SCORING_SPORTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Role / Position *</label>
                    <input
                      type="text"
                      required
                      value={sportForm.playingRole}
                      onChange={(e) => setSportForm({ ...sportForm, playingRole: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-300 mb-1">Experience (Years)</label>
                    <input
                      type="number"
                      min={0}
                      value={sportForm.experienceYears}
                      onChange={(e) => setSportForm({ ...sportForm, experienceYears: Number(e.target.value) })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <button type="submit" disabled={saving} className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl flex items-center justify-center gap-2">
                  <Activity className="w-4 h-4" /> Save {sportForm.sport} Role
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: CAREER & ACHIEVEMENTS */}
        {activeTab === 'career' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(() => api.post('/athletes/me/career', careerForm), 'Career timeline entry added!');
                setCareerForm({ ...careerForm, title: '', organization: '', description: '' });
              }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3"
            >
              <h2 className="font-black text-white text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" /> Add Career Timeline Entry
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={careerForm.eventType}
                  onChange={(e) => setCareerForm({ ...careerForm, eventType: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="DEBUT">Debut</option>
                  <option value="ACADEMY">Academy</option>
                  <option value="TEAM_JOIN">Team Join</option>
                  <option value="COMPETITION">Competition</option>
                  <option value="BREAKTHROUGH">Breakthrough</option>
                </select>
                <input
                  type="text"
                  value={careerForm.dateRange}
                  onChange={(e) => setCareerForm({ ...careerForm, dateRange: e.target.value })}
                  placeholder="2025 - 2026"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <input
                type="text"
                required
                value={careerForm.title}
                onChange={(e) => setCareerForm({ ...careerForm, title: e.target.value })}
                placeholder="Milestone title *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                value={careerForm.organization}
                onChange={(e) => setCareerForm({ ...careerForm, organization: e.target.value })}
                placeholder="Team / Academy / League"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <button type="submit" disabled={saving} className="w-full py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">
                Add to Career Timeline
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(() => api.post('/athletes/me/achievements', achForm), 'Achievement added to Vault!');
                setAchForm({ ...achForm, title: '', event: '' });
              }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3"
            >
              <h2 className="font-black text-white text-base flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" /> Add to Achievement Vault
              </h2>
              <input
                type="text"
                required
                value={achForm.title}
                onChange={(e) => setAchForm({ ...achForm, title: e.target.value })}
                placeholder="Achievement title *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={achForm.event}
                onChange={(e) => setAchForm({ ...achForm, event: e.target.value })}
                placeholder="Tournament / Event name *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={achForm.tier}
                  onChange={(e) => setAchForm({ ...achForm, tier: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="BRONZE">Bronze Tier</option>
                  <option value="SILVER">Silver Tier</option>
                  <option value="GOLD">Gold Tier</option>
                  <option value="ELITE">Elite Tier</option>
                  <option value="LEGENDARY">Legendary Tier</option>
                </select>
                <select
                  value={achForm.category}
                  onChange={(e) => setAchForm({ ...achForm, category: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="PERSONAL">Personal</option>
                  <option value="TEAM">Team</option>
                  <option value="COMPETITION">Competition</option>
                  <option value="REGIONAL">Regional / State</option>
                  <option value="NATIONAL">National</option>
                </select>
              </div>
              <button type="submit" disabled={saving} className="w-full py-2.5 bg-amber-500 text-slate-950 font-black rounded-xl">
                Save Achievement
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: MEDIA STUDIO */}
        {activeTab === 'media' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/athletes/me/media', mediaForm), 'Media moment published!');
              setMediaForm({ ...mediaForm, title: '', url: '', rightsConfirmed: false });
            }}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3 text-xs max-w-2xl"
          >
            <h2 className="font-black text-white text-base">Upload Media Moment</h2>
            <input
              type="text"
              required
              value={mediaForm.title}
              onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })}
              placeholder="Moment title *"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
            <input
              type="url"
              required
              value={mediaForm.url}
              onChange={(e) => setMediaForm({ ...mediaForm, url: e.target.value })}
              placeholder="Image URL (https://...) *"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={mediaForm.rightsConfirmed}
                onChange={(e) => setMediaForm({ ...mediaForm, rightsConfirmed: e.target.checked })}
              />
              I confirm I own or have rights/consent to publish this media moment.
            </label>
            <button type="submit" disabled={saving} className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">
              Publish Moment
            </button>
          </form>
        )}

        {/* TAB 4: ATHLETE GROWTH HUB (PRIVATE) */}
        {activeTab === 'growth' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <PathwayReportCard />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(() => api.post('/athletes/me/goals', goalForm), 'Private goal added!');
                setGoalForm({ ...goalForm, title: '', targetValue: '', reflectionNotes: '' });
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-black text-white text-base">New Personal Goal</h2>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-xs font-bold">🔒 PRIVATE</span>
              </div>
              <input
                type="text"
                required
                value={goalForm.title}
                onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                placeholder="Goal title (e.g. Sub-6.5 Bowling Economy) *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={goalForm.targetValue}
                onChange={(e) => setGoalForm({ ...goalForm, targetValue: e.target.value })}
                placeholder="Target metric (e.g. 1500 Runs) *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <textarea
                rows={2}
                value={goalForm.reflectionNotes}
                onChange={(e) => setGoalForm({ ...goalForm, reflectionNotes: e.target.value })}
                placeholder="Private self-reflection notes..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
              <button type="submit" disabled={saving} className="w-full py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">
                Save Private Goal
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {coachInvites.length > 0 && (
                <div className="bg-slate-900 border border-blue-500/30 rounded-2xl p-5 space-y-3">
                  <h2 className="font-black text-white text-sm">Coach Relationship Invitations</h2>
                  {coachInvites.map((inv) => (
                    <div key={inv.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white">{inv.coach?.fullName || 'Sports Coach'} ({inv.coach?.sport})</div>
                        <div className="text-xs text-slate-400">{inv.goalsSummary || inv.coach?.specialisation} • Status: {inv.status}</div>
                      </div>
                      {inv.status === 'PENDING' && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAction(() => api.patch(`/coach-os/invitations/${inv.id}/respond`, { status: 'ACCEPTED' }), 'Coach invitation accepted!')}
                            className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(() => api.patch(`/coach-os/invitations/${inv.id}/respond`, { status: 'REJECTED' }), 'Coach invitation declined.')}
                            className="px-3 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold text-xs"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {assignedPlans.length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h2 className="font-black text-white text-sm">Assigned Coach Training Plans</h2>
                  {assignedPlans.map((ap) => (
                    <div key={ap.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white">Plan #{ap.trainingPlanId.slice(0, 8)}</div>
                        <div className="text-xs text-slate-400">Due: {ap.dueDate || 'Flexible'} • Status: {ap.status}</div>
                      </div>
                      {ap.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => handleAction(() => api.patch(`/coach-os/assignments/${ap.id}/status`, { status: 'COMPLETED' }), 'Training plan marked completed!')}
                          className="px-3 py-1 rounded-lg bg-blue-600 text-white font-black text-xs"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
                <h2 className="font-black text-white text-base">My Growth Goals & Coach Feedback</h2>
                {dashboard?.goals?.length > 0 ? (
                  dashboard.goals.map((g: any) => (
                    <div key={g.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-sm text-white">{g.title}</span>
                        <span className="text-xs font-bold text-emerald-400">{g.targetValue}</span>
                      </div>
                      {g.reflectionNotes && <p className="text-slate-400">Reflection: {g.reflectionNotes}</p>}
                      {g.coachFeedback && (
                        <p className="text-blue-300 font-semibold">Coach Feedback: {g.coachFeedback}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">No personal goals created yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ECOSYSTEM, TEAMS, TRAINING & PROVENANCE */}
        {activeTab === 'ecosystem' && dashboard?.profile && (() => {
          const ecoAthlete = {
            ...dashboard.profile,
            matchHistory: dashboard.matchHistory || [],
            teams: dashboard.teams || [],
            coachRelationships: dashboard.coachRelationships || [],
            trainingRecords: dashboard.trainingRecords || [],
            assessments: dashboard.assessments || [],
            academies: dashboard.academies || [],
            tournaments: dashboard.tournaments || [],
            statsProvenance: dashboard.statsProvenance,
          };
          const primarySport = ecoAthlete.sportProfiles?.[0];
          const ecoTabs: Array<{ id: AthleteSectionId; label: string }> = [
            { id: 'statistics', label: 'Career Statistics' },
            { id: 'matches', label: 'Match History' },
            { id: 'tournaments', label: 'Tournament History' },
            { id: 'training', label: 'Training Plans' },
            { id: 'coaches', label: 'Coach Relationships' },
            { id: 'academy', label: 'Academy' },
            { id: 'trends', label: 'Performance Trends' },
            { id: 'certificates', label: 'Certificates' },
          ];
          return (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-black text-white text-sm">Verified vs Live-Logged Career Ledger</h2>
                  <p className="text-xs text-slate-400">
                    Inspect teams, assigned coach training, tournament history, and match-proven statistics.
                  </p>
                </div>
                <StatsProvenanceBadge
                  statsVerified={ecoAthlete.statsVerified}
                  recordedMatchCount={ecoAthlete.statsProvenance?.recordedMatchCount || 0}
                  verifiedMatchCount={ecoAthlete.statsProvenance?.verifiedMatchCount || 0}
                />
                <TrustBadge trust={(ecoAthlete as any).trust || dashboard?.trust || dashboard?.statsProvenance?.trust} />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {ecoTabs.map((et) => (
                  <button
                    key={et.id}
                    type="button"
                    onClick={() => setEcoSection(et.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap shrink-0 border ${
                      ecoSection === et.id
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    {et.label}
                  </button>
                ))}
              </div>

              <AthleteUniverseSectionView
                athlete={ecoAthlete}
                activeTab={ecoSection}
                activeSport={primarySport}
                onOpenQrPass={() => setShowQrPass(true)}
              />
            </div>
          );
        })()}
      </div>
    </div>
  );
};
