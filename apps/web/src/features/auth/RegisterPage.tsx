import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { api } from '../../lib/api.js';
import {
  Trophy,
  AlertCircle,
  Building,
  User,
  Award,
  Palette,
  MapPin,
  Upload,
  Camera,
  X,
  Sparkles,
  Check,
  ArrowRight,
  ShieldCheck,
  Radio,
  Star,
  Dumbbell,
  Calendar,
} from 'lucide-react';
import {
  USER_ROLES,
  PLAYER_REGIONS,
  PROFILE_THEMES,
  DEFAULT_SPORTS,
  sanitizeMobileDigits,
  validateIndianMobile,
} from '@sports-ghuru/shared';
import {
  AthleteTradingCard,
  getProfileTheme,
} from '../../components/athletes/AthleteTradingCard.js';

const ACADEMY_AMENITIES = [
  'Floodlights',
  'AC Indoor Courts',
  'Bowling Machine',
  'Video Analysis',
  'Girls-Only Batches',
  'Free Trial Sessions',
  'Fitness & Recovery Gym',
  'Locker Rooms',
];

const COACH_CERTIFICATIONS = [
  'NIS Certified',
  'BCCI Level 1/2',
  'AIFF License',
  'BWF Certified',
  'Former State/National Player',
  'Strength & Conditioning',
];

const COACH_MODES = ['1-on-1 Personal', 'Small Group', 'Academy Batch', 'Video Analysis'];

const ORGANISER_FORMATS = [
  'Knockout Cup',
  'League + Playoffs',
  'Round Robin',
  'Corporate Championship',
  'School / College Cup',
];

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitedTeam = searchParams.get('team') || '';

  const [role, setRole] = useState<string>(USER_ROLES.PARENT);
  const [fullName, setFullName] = useState<string>(() => searchParams.get('name') || '');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>(() => sanitizeMobileDigits(searchParams.get('phone') || ''));
  const [password, setPassword] = useState<string>('');
  const [playerRegion, setPlayerRegion] = useState<string>(PLAYER_REGIONS[0]);
  const [jerseyNumber, setJerseyNumber] = useState<string>('07');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [profileTheme, setProfileTheme] = useState<string>('EMERALD_STRIKER');
  const [interestedSports, setInterestedSports] = useState<string[]>(() => {
    const sp = searchParams.get('sport');
    return sp ? [sp] : ['Cricket'];
  });

  // Academy Owner unique state
  const [academyName, setAcademyName] = useState<string>('');
  const [campusType, setCampusType] = useState<string>('Multi-Sport Complex');
  const [academyFeeMin, setAcademyFeeMin] = useState<number>(1500);
  const [academyFeeMax, setAcademyFeeMax] = useState<number>(4000);
  const [academyAmenities, setAcademyAmenities] = useState<string[]>([
    'Floodlights',
    'Free Trial Sessions',
  ]);

  // Coach unique state
  const [coachSpecialisation, setCoachSpecialisation] = useState<string>('Technical & Match Strategy');
  const [coachExperience, setCoachExperience] = useState<number>(5);
  const [coachRate, setCoachRate] = useState<number>(600);
  const [coachCerts, setCoachCerts] = useState<string[]>(['NIS Certified']);
  const [coachMode, setCoachMode] = useState<string>('1-on-1 Personal');

  // Organiser unique state
  const [orgName, setOrgName] = useState<string>('');
  const [orgFormat, setOrgFormat] = useState<string>('Knockout Cup');
  const [orgPrizeScale, setOrgPrizeScale] = useState<string>('₹25,000 – ₹1,00,000');
  const [orgLiveScoring, setOrgLiveScoring] = useState<boolean>(true);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleRoleSwitch = (newRole: string) => {
    setRole(newRole);
    if (newRole === USER_ROLES.PARENT) setProfileTheme('EMERALD_STRIKER');
    else if (newRole === USER_ROLES.ACADEMY_OWNER) setProfileTheme('BLUE_TIGERS');
    else if (newRole === USER_ROLES.COACH) setProfileTheme('VEERA_MAGAL');
    else if (newRole === USER_ROLES.TOURNAMENT_ORGANISER) setProfileTheme('GOLD_CHAMPION');
  };

  const toggleItem = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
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
        canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
        setPhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const phoneCheck = validateIndianMobile(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please provide a valid 10-digit mobile number');
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName,
        email,
        phone: phoneCheck.digits,
        password,
        role,
      });

      if (role === USER_ROLES.ACADEMY_OWNER) {
        try {
          localStorage.setItem(
            'sg_academy_draft',
            JSON.stringify({
              name: academyName || `${fullName}'s Sports Academy`,
              campusType,
              sports: interestedSports,
              facilities: academyAmenities,
              monthlyFeeMin: academyFeeMin,
              monthlyFeeMax: academyFeeMax,
              locality: playerRegion,
              logoUrl: photoUrl,
              contactPhone: phone,
              contactEmail: email,
            })
          );
        } catch {
          // ignore
        }
        navigate('/list-your-academy');
      } else if (role === USER_ROLES.PARENT) {
        try {
          await api.post('/athletes/me', {
            displayName: fullName,
            contactPhone: phone,
            contactEmail: email,
            ageCategory: 'Open',
            playerRegion,
            jerseyNumber: jerseyNumber.trim() ? Number(jerseyNumber) : null,
            photoUrl: photoUrl || null,
            profileTheme,
            interestedSports,
            isPublic: true,
          });
        } catch {
          // Non-blocking
        }
        navigate('/athletes/me?step=avatar');
      } else if (role === USER_ROLES.COACH) {
        try {
          await api.post('/coaches/me', {
            fullName,
            contactPhone: phone,
            contactEmail: email,
            locality: playerRegion,
            sport: interestedSports[0] || 'Cricket',
            specialisation: `${coachSpecialisation} (${coachMode})`,
            experienceYears: Number(coachExperience),
            hourlyRateInr: Number(coachRate),
            qualifications: coachCerts,
            photoUrl: photoUrl || null,
          });
        } catch {
          // Non-blocking
        }
        navigate('/coach-portal');
      } else if (role === USER_ROLES.TOURNAMENT_ORGANISER) {
        navigate('/organiser-portal');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message ||
          'Registration failed. Please check your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isAthlete = role === USER_ROLES.PARENT;
  const isAcademy = role === USER_ROLES.ACADEMY_OWNER;
  const isCoach = role === USER_ROLES.COACH;
  const isOrganiser = role === USER_ROLES.TOURNAMENT_ORGANISER;
  const activeTheme = getProfileTheme(profileTheme);

  const roleMeta = isAthlete
    ? {
        title: 'Create Your Athlete Pass',
        subtitle: 'Set up your sports profile, pick your theme, and unlock your sport-matched Legend Avatar next.',
        cta: 'Create Athlete Profile & Design Avatar',
        photoLabel: 'Athlete Portrait (Optional)',
        photoHint: 'Upload your photo or pick a Legend Avatar right after sign-up.',
      }
    : isAcademy
    ? {
        title: 'Register Your Sports Academy',
        subtitle: 'Configure your campus type, facilities, monthly fee bracket, and sports offered.',
        cta: 'Create Academy Account & Continue Listing',
        photoLabel: 'Academy Crest / Campus Logo',
        photoHint: 'Shown on Academy Search cards and trial booking confirmations.',
      }
    : isCoach
    ? {
        title: 'Build Your Coach Credential',
        subtitle: 'Set your certifications, coaching format, hourly rate, and sports expertise.',
        cta: 'Create Coach Credential & Open Studio',
        photoLabel: 'Coach Headshot',
        photoHint: 'Appears on the Coaches Directory and athlete mentorship cards.',
      }
    : {
        title: 'Launch Your Organiser Command',
        subtitle: 'Configure your club brand, tournament format, prize scale, and live scoring setup.',
        cta: 'Create Organiser Account & Host Events',
        photoLabel: 'Club / Cup Emblem',
        photoHint: 'Displayed on your tournament banners and fixture schedules.',
      };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto text-center mb-8">
        <Link to="/" className="inline-flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-emerald-400 p-0.5 flex items-center justify-center">
            <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
              <Trophy className="w-5 h-5 text-emerald-400" />
            </div>
          </div>
          <span className="text-2xl font-black text-white">
            SPORTS<span className="text-emerald-400">GHURU</span>
          </span>
        </Link>
        <h1 className="mt-3 text-2xl sm:text-3xl font-black text-white">{roleMeta.title}</h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">{roleMeta.subtitle}</p>
        {invitedTeam && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            You were invited to join <strong className="text-white">{invitedTeam}</strong> — complete sign-up to claim your squad spot &amp; match stats!
          </div>
        )}
      </div>

      <div className="mx-auto max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT: ROLE-TAILORED SIGN-UP FORM */}
        <div className="lg:col-span-7 bg-slate-900/95 py-7 px-6 sm:px-8 shadow-2xl border border-slate-800 rounded-3xl">
          {error && (
            <div className="mb-5 p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Role Selection */}
          <div className="mb-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Choose Account Workspace:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: USER_ROLES.PARENT, label: 'Athlete / Player', icon: User, color: 'border-emerald-500 bg-emerald-500/15 text-emerald-300' },
                { id: USER_ROLES.ACADEMY_OWNER, label: 'Academy Owner', icon: Building, color: 'border-blue-500 bg-blue-500/15 text-blue-300' },
                { id: USER_ROLES.COACH, label: 'Sports Coach', icon: Award, color: 'border-pink-500 bg-pink-500/15 text-pink-300' },
                { id: USER_ROLES.TOURNAMENT_ORGANISER, label: 'Organiser', icon: Trophy, color: 'border-amber-400 bg-amber-400/15 text-amber-300' },
              ].map((r) => {
                const Icon = r.icon;
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRoleSwitch(r.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                      active ? `${r.color} shadow-lg` : 'bg-slate-800/70 text-slate-400 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold leading-tight">{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Photo / Logo Upload */}
            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div className="relative shrink-0">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Preview"
                    style={{ borderColor: activeTheme.borderHex }}
                    className="w-16 h-16 rounded-2xl object-cover border-2" loading="lazy" decoding="async" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-dashed border-slate-600 flex items-center justify-center text-slate-400">
                    <Camera className="w-6 h-6" />
                  </div>
                )}
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-white">{roleMeta.photoLabel}</div>
                <p className="text-xs text-slate-400 mt-0.5">{roleMeta.photoHint}</p>
                <label className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-emerald-300 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {photoUrl ? 'Change Image' : 'Upload Image'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>

            {/* Common Account Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="R. Ashwin Kumar"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="ashwin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Mobile Phone (Exact 10 Digits) *</label>
                <div className="relative">
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="9840112233"
                    value={phone}
                    onPaste={(e) => {
                      e.preventDefault();
                      setPhone(sanitizeMobileDigits(e.clipboardData.getData('text')));
                    }}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-4 pr-14 py-2.5 text-sm text-white"
                  />
                  <span
                    className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-black tabular-nums ${
                      phone.length === 10 && validateIndianMobile(phone).valid
                        ? 'text-emerald-400'
                        : phone.length === 10
                        ? 'text-red-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {phone.length}/10
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  At least 8 characters, including letters and numbers.
                </p>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Region / Locality
                </label>
                <select
                  value={playerRegion}
                  onChange={(e) => setPlayerRegion(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                >
                  {PLAYER_REGIONS.map((region) => (
                    <option key={region} value={region}>{region}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* ROLE-SPECIFIC FEATURE BLOCKS */}
            {isAthlete && (
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Preferred Jersey Number</label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    placeholder="07"
                    value={jerseyNumber}
                    onChange={(e) => setJerseyNumber(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white font-bold"
                  />
                </div>
              </div>
            )}

            {isAcademy && (
              <div className="pt-3 border-t border-slate-800 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Academy Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Marina Elite Academy"
                      value={academyName}
                      onChange={(e) => setAcademyName(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Campus Type</label>
                    <select
                      value={campusType}
                      onChange={(e) => setCampusType(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    >
                      <option value="Multi-Sport Complex">Multi-Sport Complex</option>
                      <option value="Outdoor Turf Arena">Outdoor Turf Arena</option>
                      <option value="AC Indoor Courts">AC Indoor Courts</option>
                      <option value="School / College Ground">School / College Ground</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Min Monthly Fee (₹)</label>
                    <input
                      type="number"
                      value={academyFeeMin}
                      onChange={(e) => setAcademyFeeMin(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Max Monthly Fee (₹)</label>
                    <input
                      type="number"
                      value={academyFeeMax}
                      onChange={(e) => setAcademyFeeMax(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Campus Facilities & Amenities</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ACADEMY_AMENITIES.map((am) => {
                      const active = academyAmenities.includes(am);
                      return (
                        <button
                          key={am}
                          type="button"
                          onClick={() => toggleItem(academyAmenities, setAcademyAmenities, am)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            active ? 'bg-blue-500 text-white border-blue-400' : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {am}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {isCoach && (
              <div className="pt-3 border-t border-slate-800 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Coaching Specialisation *</label>
                    <input
                      type="text"
                      required
                      value={coachSpecialisation}
                      onChange={(e) => setCoachSpecialisation(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Experience (Yrs)</label>
                    <input
                      type="number"
                      min={0}
                      value={coachExperience}
                      onChange={(e) => setCoachExperience(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Hourly Rate (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={coachRate}
                      onChange={(e) => setCoachRate(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Coaching Mode</label>
                    <select
                      value={coachMode}
                      onChange={(e) => setCoachMode(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {COACH_MODES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Certifications & Credentials</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COACH_CERTIFICATIONS.map((cert) => {
                      const active = coachCerts.includes(cert);
                      return (
                        <button
                          key={cert}
                          type="button"
                          onClick={() => toggleItem(coachCerts, setCoachCerts, cert)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            active ? 'bg-pink-500 text-white border-pink-400' : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {cert}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {isOrganiser && (
              <div className="pt-3 border-t border-slate-800 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Club / Organisation Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Madras Sports Collective"
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Primary Format</label>
                    <select
                      value={orgFormat}
                      onChange={(e) => setOrgFormat(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    >
                      {ORGANISER_FORMATS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Typical Prize Pool Scale</label>
                    <select
                      value={orgPrizeScale}
                      onChange={(e) => setOrgPrizeScale(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    >
                      <option value="Trophies & Medals">Trophies & Medals</option>
                      <option value="₹10,000 – ₹25,000">₹10,000 – ₹25,000</option>
                      <option value="₹25,000 – ₹1,00,000">₹25,000 – ₹1,00,000</option>
                      <option value="₹1,00,000+ State Open">₹1,00,000+ State Open</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={orgLiveScoring}
                        onChange={(e) => setOrgLiveScoring(e.target.checked)}
                      />
                      Enable Live Match Scoring Engine
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* ALL SPORTS + THEME PICKER */}
            <div className="pt-3 border-t border-slate-800 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-200">
                    {isAcademy
                      ? 'Sports Offered'
                      : isCoach
                      ? 'Sports Coached'
                      : isOrganiser
                      ? 'Tournament Sports'
                      : 'Sports Preferences'}
                  </label>
                  <span className="text-xs font-bold text-emerald-400">{interestedSports.length} selected</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  {DEFAULT_SPORTS.map((sp) => {
                    const active = interestedSports.includes(sp.name);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => toggleItem(interestedSports, setInterestedSports, sp.name)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border transition-all flex items-center gap-1 ${
                          active
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                            : 'bg-slate-800/90 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {sp.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-200 mb-2">
                  <Palette className="w-3.5 h-3.5 text-cyan-400" /> Card Theme
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PROFILE_THEMES.map((t) => {
                    const active = profileTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setProfileTheme(t.id)}
                        style={{
                          background: t.swatchCss,
                          borderColor: active ? '#ffffff' : `${t.borderHex}90`,
                          boxShadow: active ? `0 0 18px ${t.borderHex}80` : undefined,
                        }}
                        className={`rounded-xl p-2 border-2 text-left transition-all ${
                          active ? 'scale-[1.03]' : 'opacity-80 hover:opacity-100'
                        }`}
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
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 hover:brightness-110 text-white font-black text-sm rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 mt-2 flex items-center justify-center gap-2"
            >
              {loading ? 'Creating Workspace...' : <>{roleMeta.cta}<ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-slate-400">
            Already have an account? <Link to="/login" className="font-bold text-blue-400 hover:text-blue-300">Sign In</Link>
          </div>
        </div>

        {/* RIGHT: 4 COMPLETELY DISTINCT ROLE-SPECIFIC PREVIEWS */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-8">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {isAthlete
                ? 'Player Trading Card'
                : isAcademy
                ? 'Academy Campus Listing'
                : isCoach
                ? 'Coach Mentor Card'
                : 'Championship Ticket Pass'}
            </span>
            <span className="text-xs text-slate-400">Live preview</span>
          </div>

          {/* 1. ATHLETE TRADING CARD */}
          {isAthlete && (
            <AthleteTradingCard
              displayName={fullName || 'Your Athlete Name'}
              photoUrl={photoUrl}
              jerseyNumber={jerseyNumber}
              profileTheme={profileTheme}
              playerRegion={playerRegion}
              city="Chennai"
              interestedSports={interestedSports}
              primarySport={interestedSports[0]}
              careerStatus="New Challenger"
            />
          )}

          {/* 2. ACADEMY CAMPUS SHOWCASE CARD */}
          {isAcademy && (
            <div
              style={{ borderColor: activeTheme.borderHex }}
              className="rounded-3xl border-2 bg-slate-900 overflow-hidden shadow-2xl text-white"
            >
              <div style={{ background: activeTheme.swatchCss }} className="h-24 p-4 flex items-start justify-between">
                <span className="px-2.5 py-1 rounded-full bg-black/40 text-xs font-black uppercase tracking-wider">
                  {campusType}
                </span>
                {academyAmenities.includes('Free Trial Sessions') && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-400 text-slate-950 text-xs font-black">
                    ✓ FREE TRIAL
                  </span>
                )}
              </div>
              <div className="p-5 -mt-8 space-y-4">
                <div className="flex items-end gap-3">
                  <div
                    style={{ borderColor: activeTheme.borderHex }}
                    className="w-16 h-16 rounded-2xl bg-slate-950 border-2 flex items-center justify-center overflow-hidden shadow-xl shrink-0"
                  >
                    {photoUrl ? (
                      <img src={photoUrl} alt="Logo" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                    ) : (
                      <Building className="w-8 h-8" style={{ color: activeTheme.accentHex }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black truncate">{academyName || 'Your Academy Name'}</h3>
                    <p className="text-xs text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {playerRegion}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <div className="text-xs text-slate-400 uppercase font-bold">Monthly Fee</div>
                    <div className="font-black text-emerald-400 mt-0.5">₹{academyFeeMin} – ₹{academyFeeMax}</div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <div className="text-xs text-slate-400 uppercase font-bold">Sports</div>
                    <div className="font-black text-white mt-0.5 truncate">{interestedSports.join(', ') || 'Cricket'}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {academyAmenities.slice(0, 6).map((a) => (
                    <span key={a} className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-xs font-semibold text-blue-200">
                      <Dumbbell className="w-2.5 h-2.5 inline mr-1" />{a}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. COACH MENTOR & BOOKING CARD */}
          {isCoach && (
            <div
              style={{ background: activeTheme.cardCss, borderColor: activeTheme.borderHex }}
              className="rounded-3xl border-2 p-6 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-black uppercase">
                  {coachMode}
                </span>
                <span className="flex items-center gap-1 text-xs font-black text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-300" /> 5.0 Mentor
                </span>
              </div>

              <div className="flex items-center gap-4">
                {photoUrl ? (
                  <img src={photoUrl} alt="Coach" className="w-20 h-20 rounded-full object-cover border-2 border-white/40" loading="lazy" decoding="async" />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-black/30 border-2 border-white/30 flex items-center justify-center">
                    <Award className="w-9 h-9" style={{ color: activeTheme.accentHex }} />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-xl font-black truncate">{fullName || 'Coach Name'}</h3>
                  <p className="text-xs font-bold" style={{ color: activeTheme.accentHex }}>
                    {interestedSports[0] || 'Cricket'} • {coachExperience} yrs experience
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">{coachSpecialisation}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {coachCerts.map((c) => (
                  <span key={c} className="px-2.5 py-0.5 rounded-full bg-black/35 border border-white/15 text-xs font-bold text-emerald-300">
                    <ShieldCheck className="w-3 h-3 inline mr-1" />{c}
                  </span>
                ))}
              </div>

              <div className="pt-3 border-t border-white/15 flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase text-slate-300">Session Rate</div>
                  <div className="text-xl font-black text-emerald-300">₹{coachRate}/hr</div>
                </div>
                <span className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-black">
                  Book 1-on-1 Session
                </span>
              </div>
            </div>
          )}

          {/* 4. ORGANISER CHAMPIONSHIP TICKET PASS */}
          {isOrganiser && (
            <div
              style={{ background: activeTheme.cardCss, borderColor: activeTheme.borderHex }}
              className="rounded-3xl border-2 text-white shadow-2xl overflow-hidden"
            >
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase">
                    {orgFormat}
                  </span>
                  {orgLiveScoring && (
                    <span className="flex items-center gap-1 text-xs font-black text-emerald-300">
                      <Radio className="w-3 h-3 animate-pulse" /> LIVE SCORING READY
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Org" className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400" loading="lazy" decoding="async" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-black/35 border-2 border-amber-400/50 flex items-center justify-center">
                      <Trophy className="w-8 h-8 text-amber-300" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-xl font-black truncate">{orgName || 'Your Organisation'}</h3>
                    <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {playerRegion} • Host: {fullName || 'Director'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Ticket Perforation Divider */}
              <div className="border-t-2 border-dashed border-white/20 px-6 py-4 bg-black/25 flex items-center justify-between text-xs">
                <div>
                  <div className="text-xs uppercase text-slate-400 font-bold">Prize Scale</div>
                  <div className="font-black text-amber-300">{orgPrizeScale}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase text-slate-400 font-bold">Sports</div>
                  <div className="font-bold text-white flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-emerald-400" />
                    {interestedSports.slice(0, 2).join(', ') || 'Multi-Sport'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
