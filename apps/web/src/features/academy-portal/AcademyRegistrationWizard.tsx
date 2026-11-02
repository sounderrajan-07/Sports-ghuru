import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  Building2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Trophy,
  ShieldCheck,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { CHENNAI_LOCALITIES, DEFAULT_SPORTS } from '@sports-ghuru/shared';

export const AcademyRegistrationWizard: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);

  // Form states
  const [name, setName] = useState<string>('');
  const [tagline, setTagline] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [primaryPhone, setPrimaryPhone] = useState<string>(user?.phone || '');
  const [primaryEmail, setPrimaryEmail] = useState<string>(user?.email || '');
  const [website, setWebsite] = useState<string>('');

  const [sports, setSports] = useState<string[]>(['Cricket']);
  const [ageGroups, setAgeGroups] = useState<string[]>(['Under-12', 'Under-16']);

  const [locations, setLocations] = useState<any[]>([
    { branchName: 'Main Campus', addressLine1: '', locality: 'Anna Nagar', city: 'Chennai', pinCode: '600040' },
  ]);

  const [monthlyFeeMin, setMonthlyFeeMin] = useState<number>(3000);
  const [monthlyFeeMax, setMonthlyFeeMax] = useState<number>(5500);
  const [hasFreeTrial, setHasFreeTrial] = useState<boolean>(true);
  const [facilities, setFacilities] = useState<string[]>(['Turf Grounds', 'Floodlights', 'Equipment Provided']);

  const toggleSport = (sportName: string) => {
    if (sports.includes(sportName)) {
      if (sports.length > 1) setSports(sports.filter((s) => s !== sportName));
    } else {
      setSports([...sports, sportName]);
    }
  };

  const addLocation = () => {
    setLocations([
      ...locations,
      { branchName: `Branch ${locations.length + 1}`, addressLine1: '', locality: 'Velachery', city: 'Chennai', pinCode: '600042' },
    ]);
  };

  const removeLocation = (index: number) => {
    if (locations.length > 1) {
      setLocations(locations.filter((_, i) => i !== index));
    }
  };

  const updateLocation = (index: number, field: string, val: string) => {
    const updated = [...locations];
    updated[index][field] = val;
    setLocations(updated);
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/list-your-academy');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await api.post('/academies/register', {
        name,
        tagline,
        description,
        primaryPhone,
        primaryEmail,
        website: website || undefined,
        sports,
        ageGroups,
        locations,
        monthlyFeeMin: Number(monthlyFeeMin),
        monthlyFeeMax: Number(monthlyFeeMax),
        hasFreeTrial,
        facilities,
        coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      });

      if (res.data.success) {
        setSubmittedSuccess(true);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to submit academy. Please verify required fields.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedSuccess) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-20 px-4">
        <div className="max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-500/10">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white">Academy Submitted for Verification!</h2>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              Your academy profile for <strong className="text-white">{name}</strong> has been submitted. Our sports admin team verifies credentials within 24-48 hours before publication on the Chennai marketplace.
            </p>
          </div>

          <div className="bg-slate-800/80 rounded-2xl p-4 text-left border border-slate-700 text-xs text-slate-300 space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">Status:</span>
              <span className="font-bold text-amber-400">SUBMITTED (Under Review)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Sports:</span>
              <span className="font-semibold text-white">{sports.join(', ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Branches:</span>
              <span className="font-semibold text-white">{locations.length} Locations</span>
            </div>
          </div>

          <button
            onClick={() => navigate('/academy-portal')}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-colors shadow-lg"
          >
            Go to Academy Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold mb-3">
            <ShieldCheck className="w-4 h-4" />
            Join Chennai&apos;s Sports Marketplace
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Register Your Sports Academy</h1>
          <p className="text-sm text-slate-400 mt-2">
            Step {step} of 4 • Complete details to start receiving verified student trial leads.
          </p>
        </div>

        {/* Progress Tracker */}
        <div className="flex items-center justify-between mb-8 px-4">
          {['Basic Profile', 'Sports & Ages', 'Chennai Branches', 'Fees & Finish'].map((title, i) => {
            const stepNum = i + 1;
            const isCompleted = step > stepNum;
            const isCurrent = step === stepNum;
            return (
              <div key={title} className="flex flex-col items-center flex-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isCompleted
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : isCurrent
                      ? 'bg-blue-600 text-white ring-4 ring-blue-500/20'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {isCompleted ? '✓' : stepNum}
                </div>
                <span className={`text-[10px] mt-1 font-semibold hidden sm:block ${isCurrent ? 'text-white' : 'text-slate-500'}`}>
                  {title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Form Container */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Basic Information */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white mb-2">Academy & Contact Details</h2>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Academy Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Marina Waves Football Academy"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Tagline / Mission</label>
                <input
                  type="text"
                  placeholder="e.g. Professional grassroots training with European certified coaches"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Detailed Description * (20+ chars)</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe your coaching philosophy, infrastructure, student success track record..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Official Mobile *</label>
                  <input
                    type="tel"
                    required
                    placeholder="9840112233"
                    value={primaryPhone}
                    onChange={(e) => setPrimaryPhone(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="info@myacademy.in"
                    value={primaryEmail}
                    onChange={(e) => setPrimaryEmail(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Website URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://myacademy.in"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Sports Categories */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white mb-1">Sports Disciplines Offered</h2>
                <p className="text-xs text-slate-400">Select all sports programs conducted at your academy.</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {DEFAULT_SPORTS.map((sp) => {
                  const selected = sports.includes(sp.name);
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => toggleSport(sp.name)}
                      className={`p-3 rounded-xl border text-xs font-bold text-left transition-all flex items-center justify-between ${
                        selected
                          ? 'bg-blue-600/20 text-blue-400 border-blue-500'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <span>{sp.name}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-800">
                <h3 className="text-sm font-bold text-white mb-2">Age Groups Trained</h3>
                <div className="flex flex-wrap gap-2">
                  {['Under-6', 'Under-10', 'Under-14', 'Under-18', 'Adults'].map((ag) => {
                    const sel = ageGroups.includes(ag);
                    return (
                      <button
                        key={ag}
                        type="button"
                        onClick={() => {
                          if (sel) {
                            if (ageGroups.length > 1) setAgeGroups(ageGroups.filter((a) => a !== ag));
                          } else {
                            setAgeGroups([...ageGroups, ag]);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                          sel
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {ag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Branches & Locations */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Chennai Branch Locations</h2>
                  <p className="text-xs text-slate-400">Add the physical grounds where your academy conducts practice.</p>
                </div>
                <button
                  type="button"
                  onClick={addLocation}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Branch
                </button>
              </div>

              <div className="space-y-4">
                {locations.map((loc, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">Branch #{idx + 1}</span>
                      {locations.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLocation(idx)}
                          className="text-red-400 hover:text-red-300 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">Branch Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Anna Nagar Turf Center"
                          value={loc.branchName}
                          onChange={(e) => updateLocation(idx, 'branchName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">Locality (Chennai) *</label>
                        <select
                          value={loc.locality}
                          onChange={(e) => updateLocation(idx, 'locality', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {CHENNAI_LOCALITIES.map((l) => (
                            <option key={l} value={l}>{l}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">Street Address *</label>
                        <input
                          type="text"
                          required
                          placeholder="Street, Landmark"
                          value={loc.addressLine1}
                          onChange={(e) => updateLocation(idx, 'addressLine1', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">PIN Code *</label>
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="600040"
                          value={loc.pinCode}
                          onChange={(e) => updateLocation(idx, 'pinCode', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: Fees, Facilities & Review */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white mb-1">Fee Structure & Trial Availability</h2>
                <p className="text-xs text-slate-400">Set monthly fee guidance for prospective students.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Monthly Fee Min (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={monthlyFeeMin}
                    onChange={(e) => setMonthlyFeeMin(parseInt(e.target.value, 10))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Monthly Fee Max (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={monthlyFeeMax}
                    onChange={(e) => setMonthlyFeeMax(parseInt(e.target.value, 10))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              {/* Free Trial Toggle */}
              <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-800/40 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-emerald-400">Offer Free Trial Sessions</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Academies offering free trials receive 4x more prospective student admissions.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={hasFreeTrial}
                  onChange={(e) => setHasFreeTrial(e.target.checked)}
                  className="w-5 h-5 rounded text-emerald-500 bg-slate-800 border-slate-700 focus:ring-emerald-400"
                />
              </div>

              {/* Review Summary */}
              <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs text-slate-300 space-y-2">
                <h4 className="font-bold text-white mb-2">Review Summary:</h4>
                <p>Academy: <strong className="text-white">{name || 'Unnamed'}</strong></p>
                <p>Sports: <strong className="text-white">{sports.join(', ')}</strong></p>
                <p>Locations: <strong className="text-white">{locations.map((l) => l.locality).join(', ')}</strong></p>
                <p>Trial Availability: <strong className="text-emerald-400">{hasFreeTrial ? 'Enabled' : 'Disabled'}</strong></p>
              </div>
            </div>
          )}

          {/* Form Navigation Controls */}
          <div className="mt-8 pt-6 border-t border-slate-800 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous Step
              </button>
            ) : <div />}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && (!name.trim() || description.length < 20)) {
                    setError('Please enter a valid academy name and at least 20 characters description.');
                    return;
                  }
                  setError(null);
                  setStep(step + 1);
                }}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-md"
              >
                Next Step
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
              >
                {submitting ? 'Submitting Profile...' : 'Submit Academy For Approval'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

