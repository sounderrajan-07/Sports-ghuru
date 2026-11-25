import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const AthleteDashboardPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [profileForm, setProfileForm] = useState({
    displayName: '',
    ageCategory: 'Open',
    gender: 'Male',
    city: 'Chennai',
    locality: '',
    bio: '',
    coachName: '',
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
    personalBest: '',
    experienceYears: 2,
    achievementsText: '',
  });

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/athletes/me/dashboard');
      if (res.data.success) {
        setDashboard(res.data.data);
        const p = res.data.data.profile;
        setProfileForm({
          displayName: p.displayName || '',
          ageCategory: p.ageCategory || 'Open',
          gender: p.gender || 'Male',
          city: p.city || 'Chennai',
          locality: p.locality || '',
          bio: p.bio || '',
          coachName: p.coachName || '',
          isMinor: Boolean(p.isMinor),
          isPublic: Boolean(p.isPublic),
        });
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await api.post('/athletes/me', profileForm);
      setMessage('Athlete profile updated successfully!');
      await fetchDashboard();
    } catch (err: any) {
      setMessage(err.response?.data?.error?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const achievements = sportForm.achievementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.post('/athletes/me/sports', {
        ...sportForm,
        achievements,
      });
      setMessage(`${sportForm.sport} profile saved!`);
      await fetchDashboard();
    } catch (err: any) {
      setMessage(err.response?.data?.error?.message || 'Failed to save sport profile');
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-emerald-400 mb-3" />
        <h2 className="text-2xl font-black text-white">Athlete Performance Dashboard</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md">
          Log in to manage your multi-sport athlete profile, privacy settings, match history, and auto-calculated statistics.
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
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Loading dashboard...</div>;
  }

  const profile = dashboard?.profile;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">ATHLETE PERFORMANCE HUB</span>
            <h1 className="text-3xl font-black text-white mt-1">My Multi-Sport Profile & Stats</h1>
          </div>
          {profile && (
            <Link
              to={`/athletes/${profile.shareSlug}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl"
            >
              <Share2 className="w-4 h-4" /> View Public Shareable Profile
            </Link>
          )}
        </div>

        {message && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {message}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Basic Profile Form */}
          <form onSubmit={handleSaveProfile} className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-white text-base">Basic Profile & Privacy</h2>
              {profile?.isVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" /> VERIFIED
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Display Name *</label>
                <input
                  type="text"
                  required
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Age Category</label>
                <input
                  type="text"
                  value={profileForm.ageCategory}
                  onChange={(e) => setProfileForm({ ...profileForm, ageCategory: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Gender</label>
                <select
                  value={profileForm.gender}
                  onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Locality</label>
                <input
                  type="text"
                  value={profileForm.locality}
                  onChange={(e) => setProfileForm({ ...profileForm, locality: e.target.value })}
                  placeholder="Anna Nagar"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Coach Name</label>
                <input
                  type="text"
                  value={profileForm.coachName}
                  onChange={(e) => setProfileForm({ ...profileForm, coachName: e.target.value })}
                  placeholder="Optional"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Bio / Introduction</label>
                <textarea
                  rows={2}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs pt-2">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileForm.isMinor}
                  onChange={(e) => setProfileForm({ ...profileForm, isMinor: e.target.checked, isPublic: e.target.checked ? false : profileForm.isPublic })}
                />
                Minor Athlete (Private by default)
              </label>
              {!profileForm.isMinor && (
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.isPublic}
                    onChange={(e) => setProfileForm({ ...profileForm, isPublic: e.target.checked })}
                  />
                  Publicly Shareable Profile
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Save Basic Profile
            </button>
          </form>

          {/* Add / Update Sport Profile */}
          <form onSubmit={handleSaveSport} className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-black text-white text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-400" /> Add / Update Sport Profile
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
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
                  <option value="Athletics">Athletics</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Playing Role / Position *</label>
                <input
                  type="text"
                  required
                  value={sportForm.playingRole}
                  onChange={(e) => setSportForm({ ...sportForm, playingRole: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              {sportForm.sport === 'Cricket' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Batting Style</label>
                    <input
                      type="text"
                      value={sportForm.battingStyle}
                      onChange={(e) => setSportForm({ ...sportForm, battingStyle: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Bowling Style</label>
                    <input
                      type="text"
                      value={sportForm.bowlingStyle}
                      onChange={(e) => setSportForm({ ...sportForm, bowlingStyle: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                </>
              )}

              {sportForm.sport === 'Football' && (
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Preferred Foot</label>
                  <select
                    value={sportForm.preferredFoot}
                    onChange={(e) => setSportForm({ ...sportForm, preferredFoot: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="Right">Right</option>
                    <option value="Left">Left</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
              )}

              {(sportForm.sport === 'Badminton' || sportForm.sport === 'Tennis') && (
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Playing Hand</label>
                  <select
                    value={sportForm.playingHand}
                    onChange={(e) => setSportForm({ ...sportForm, playingHand: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="Right-Handed">Right-Handed</option>
                    <option value="Left-Handed">Left-Handed</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-300 mb-1">Experience (Years)</label>
                <input
                  type="number"
                  min={0}
                  value={sportForm.experienceYears}
                  onChange={(e) => setSportForm({ ...sportForm, experienceYears: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Achievements (one per line)</label>
                <textarea
                  rows={2}
                  value={sportForm.achievementsText}
                  onChange={(e) => setSportForm({ ...sportForm, achievementsText: e.target.value })}
                  placeholder="District U-19 Winner&#10;Player of the Match vs Mylapore XI"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2"
            >
              <Activity className="w-4 h-4" /> Save {sportForm.sport} Profile
            </button>
          </form>
        </div>

        {/* Registered Sport Profiles & Stats Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h2 className="font-black text-white text-base flex items-center gap-2 mb-4">
            <Trophy className="w-4 h-4 text-amber-400" /> My Registered Sports & Auto-Calculated Stats
          </h2>
          {profile?.sportProfiles?.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profile.sportProfiles.map((sp: any) => (
                <div key={sp.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-black text-sm text-emerald-400">{sp.sport}</span>
                    <span className="text-xs text-slate-400">{sp.playingRole}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center mt-3">
                    {Object.entries(sp.stats || {})
                      .filter(([k]) => k !== 'monthlyTrend')
                      .slice(0, 6)
                      .map(([k, v]) => (
                        <div key={k} className="bg-slate-900 rounded-lg p-2">
                          <div className="text-[9px] text-slate-500 uppercase">{k}</div>
                          <div className="text-sm font-black text-white">{String(v)}</div>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Add a sport profile above to start tracking your career stats.</p>
          )}
        </div>
      </div>
    </div>
  );
};
