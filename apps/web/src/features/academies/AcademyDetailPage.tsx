import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { TrustBadge } from '../../components/common/TrustBadge.js';
import { MobileStickyCTA } from '../../components/common/MobileStickyCTA.js';
import { useSeo } from '../../lib/seo.js';
import { TrialRequestModal } from '../trials/TrialRequestModal.js';
import {
  MapPin,
  Trophy,
  ShieldCheck,
  Star,
  Sparkles,
  Phone,
  Mail,
  Globe,
  Users,
  Award,
  CheckCircle2,
  Calendar,
  Clock,
  ArrowLeft,
} from 'lucide-react';

export const AcademyDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [academy, setAcademy] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [trialModalOpen, setTrialModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const fetchAcademy = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/academies/${slug}`);
        if (res.data.success) {
          setAcademy(res.data.data);
        }
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Academy not found');
      } finally {
        setLoading(false);
      }
    };

    if (slug) fetchAcademy();
  }, [slug]);

  useSeo(
    academy
      ? {
          title: `${academy.name} — ${academy.tagline || 'Sports Academy in Chennai'}`,
          description: (academy.tagline || academy.description || '').slice(0, 160),
          image: academy.coverImageUrl || academy.coverPhotoUrl,
        }
      : null,
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400" />
      </div>
    );
  }

  if (error || !academy) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-20 text-center">
        <h2 className="text-2xl font-bold text-white">Academy Not Found</h2>
        <p className="text-slate-400 mt-2">{error || 'The requested academy profile is unavailable.'}</p>
        <Link
          to="/academies"
          className="mt-6 inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors"
        >
          Return to Academies Search
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-36 lg:pb-20">
      {/* Top Banner Hero */}
      <div className="relative h-80 sm:h-96 w-full overflow-hidden bg-slate-900 border-b border-slate-800 sg-on-dark">
        <img
          src={academy.coverImageUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1600&q=80'}
          alt={academy.name}
          className="w-full h-full object-cover" loading="lazy" decoding="async" />
        <div className="absolute inset-0 sg-hero-scrim" aria-hidden="true" />

        <div className="absolute top-6 left-4 sm:left-8">
          <Link
            to="/academies"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-xs font-bold text-slate-300 hover:text-white backdrop-blur-md border border-slate-700/80 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Academies
          </Link>
        </div>

        {/* Hero Content Overlay */}
        <div className="absolute bottom-6 left-0 right-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {academy.sports?.map((s: string) => (
                  <Badge key={s} variant="sport">{s}</Badge>
                ))}
                <Badge variant="verified">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Academy
                </Badge>
                {academy.hasFreeTrial && (
                  <Badge variant="success">
                    <Sparkles className="w-3.5 h-3.5" />
                    Free Trial Available
                  </Badge>
                )}
              </div>

              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">{academy.name}</h1>
              {academy.tagline && (
                <p className="text-sm sm:text-base text-slate-300 mt-1 max-w-2xl">{academy.tagline}</p>
              )}
            </div>

            {/* Direct Booking CTA */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setTrialModalOpen(true)}
                className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-black text-sm rounded-xl transition-all shadow-xl shadow-blue-500/25 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Book Free Trial Session
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Profile Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Cols: Details */}
          <div className="lg:col-span-2 space-y-8">
            {/* Overview / About */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h2 className="text-xl font-bold text-white mb-4">About the Academy</h2>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {academy.description}
              </p>

              {/* Age Groups & Sports pills */}
              <div className="mt-6 pt-6 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Age Eligibility</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {academy.ageGroups?.map((ag: string) => (
                      <span key={ag} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 font-semibold border border-slate-700">
                        {ag}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Sports Offered</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {academy.sports?.map((sp: string) => (
                      <span key={sp} className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-xs text-blue-400 font-semibold border border-blue-500/20">
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Coaches Roster */}
            {academy.coaches?.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-400" />
                    Certified Coaching Staff
                  </h2>
                  <span className="text-xs text-slate-400">{academy.coaches.length} Coaches</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {academy.coaches.map((c: any) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 flex items-start gap-3"
                    >
                      <div className="w-10 h-10 rounded-full bg-blue-600/20 text-blue-400 font-black flex items-center justify-center shrink-0">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white">{c.name}</h4>
                        <p className="text-xs text-emerald-400 font-medium mt-0.5">{c.qualification}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {c.experienceYears} Years Coaching • {c.sport}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Facilities & Amenities */}
            {academy.facilities?.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <h2 className="text-xl font-bold text-white mb-4">Training Facilities & Infrastructure</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {academy.facilities.map((fac: string) => (
                    <div
                      key={fac}
                      className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{fac}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Locations in Chennai */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-400" />
                Branches & Training Grounds
              </h2>

              <div className="space-y-4">
                {academy.locations?.map((loc: any) => (
                  <div
                    key={loc.id}
                    className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 flex items-start justify-between gap-4"
                  >
                    <div>
                      <h4 className="font-bold text-sm text-white">{loc.branchName}</h4>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {loc.addressLine1}, {loc.locality}, {loc.city} - {loc.pinCode}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-blue-500/10 text-xs font-bold text-blue-400 border border-blue-500/20 whitespace-nowrap">
                      {loc.locality}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Col: Quick Actions & Details */}
          <div className="space-y-6">
            {/* Verified Stats trust score (Phase 2) */}
            {academy.trustSummary && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Verified Stats Score
                </h3>
                <TrustBadge trust={academy.trustSummary} />
                <p className="text-xs text-slate-400 leading-relaxed">
                  {academy.trustSummary.totalMatches > 0 ? (
                    <>
                      <strong className="text-white">{academy.trustSummary.verifiedMatches} of {academy.trustSummary.totalMatches}</strong>{' '}
                      completed matches at this academy are independently verified ({academy.trustSummary.verifiedShare}%).
                      Tournament-verified: {academy.trustSummary.counts?.TOURNAMENT_VERIFIED || 0} · Academy-verified:{' '}
                      {academy.trustSummary.counts?.ACADEMY_VERIFIED || 0} · Official-scored:{' '}
                      {academy.trustSummary.counts?.OFFICIAL_SCORED || 0} · Self-scored: {academy.trustSummary.counts?.SELF_SCORED || 0}.
                    </>
                  ) : (
                    'No completed matches recorded at this academy yet — verified results will build this score.'
                  )}
                </p>
              </div>
            )}

            {/* Free Trial Booking Card */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/40 border border-blue-500/30 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                100% Free Trial Available
              </div>

              <h3 className="text-xl font-bold text-white">Experience A Practice Session</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Meet the coaching team, participate in training drills, and assess batch fit with zero obligations.
              </p>

              <div className="mt-6 pt-6 border-t border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Monthly Fees:</span>
                  <span className="font-bold text-white text-sm">
                    ₹{academy.monthlyFeeMin?.toLocaleString() || '2,500'} - ₹{academy.monthlyFeeMax?.toLocaleString() || '5,000'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Trial Fee:</span>
                  <span className="font-bold text-emerald-400 uppercase">FREE (₹0)</span>
                </div>
              </div>

              <button
                onClick={() => setTrialModalOpen(true)}
                className="mt-6 w-full py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-500/20"
              >
                Request Free Trial Session
              </button>
            </div>

            {/* Official Contact Info */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Contact & Support</h3>

              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-emerald-400" />
                  <span>{academy.primaryPhone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-emerald-400" />
                  <span>{academy.primaryEmail}</span>
                </div>
                {academy.website && /^https?:\/\//i.test(academy.website) && (
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-blue-400" />
                    <a
                      href={academy.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-blue-400 hover:underline truncate"
                    >
                      {academy.website}
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky mobile booking CTA (above MobileBottomNav) */}
      {academy.hasFreeTrial && (
        <MobileStickyCTA
          primaryLabel="Book Free Trial Session"
          onPrimary={() => setTrialModalOpen(true)}
          secondaryText={
            academy.monthlyFeeStarting
              ? `From ₹${Number(academy.monthlyFeeStarting).toLocaleString('en-IN')}/mo`
              : undefined
          }
        />
      )}

      {/* Trial Modal */}
      <TrialRequestModal
        isOpen={trialModalOpen}
        onClose={() => setTrialModalOpen(false)}
        academyId={academy.id}
        academyName={academy.name}
        sports={academy.sports || ['Cricket']}
      />
    </div>
  );
};

