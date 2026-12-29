import React, { useState, useEffect } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { ShareBar } from '../../components/common/ShareBar.js';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';
import { QrPassportScannerModal } from '../../components/athletes/QrPassportScannerModal.js';
import { Modal } from '../../components/common/Modal.js';
import {
  UserCheck,
  Search,
  MapPin,
  ShieldCheck,
  ChevronLeft,
  Lock,
  QrCode,
  Bell,
  BellRing,
  GitCompare,
  Bookmark,
  Flag,
  Flame,
} from 'lucide-react';
import { getProfileTheme, getLegendAvatar } from '../../components/athletes/AthleteTradingCard.js';
import {
  ATHLETE_UNIVERSE_SECTIONS,
  AthleteSectionId,
  AthleteUniverseSectionView,
  StatsProvenanceBadge,
} from '../../components/athletes/AthleteUniverseSections.js';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { TrustBadge } from '../../components/common/TrustBadge.js';

export const AthletesPage: React.FC = () => {
  const { isFollowed, toggleFollow } = usePreferences();
  const [sport, setSport] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [sport, gender, verifiedOnly, search]);

  const athletesQuery = useQuery({
    queryKey: ['athletes-list', sport, gender, verifiedOnly, search.trim(), page],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (sport !== 'ALL') params.set('sport', sport);
      if (gender !== 'ALL') params.set('gender', gender);
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      if (search.trim()) params.set('search', search.trim());
      params.set('page', String(page));
      params.set('limit', '24');
      const res = await api.get(`/athletes?${params.toString()}`);
      return {
        items: res.data?.success ? res.data.data || [] : [],
        pagination: res.data?.pagination || { page: 1, limit: 24, total: 0, totalPages: 1 },
      };
    },
  });

  const athletes: any[] = athletesQuery.data?.items || [];
  const pagination = athletesQuery.data?.pagination || { page: 1, limit: 24, total: 0, totalPages: 1 };
  const loading = athletesQuery.isLoading && !athletesQuery.data;

  const displayedAthletes = shortlistedOnly
    ? athletes.filter((a) => isFollowed(a.id))
    : athletes;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-widest mb-2">
              <UserCheck className="w-4 h-4" />
              <span>SPORTS GHURU • ATHLETE UNIVERSE</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Verified Athletes & Performance Intelligence
            </h1>
            <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
              Explore multi-sport athlete identities, Player DNA analytics, career timelines, and verified match records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setShowQrScanner(true)}
              className="px-4 py-3 bg-slate-900 border border-emerald-500/40 hover:border-emerald-400 text-emerald-300 font-black text-xs rounded-xl flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4" /> Scan Athlete QR
            </button>
            <Link
              to="/athletes/compare"
              className="px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl flex items-center gap-1.5"
            >
              <GitCompare className="w-4 h-4" /> Compare Players
            </Link>
            <Link
              to="/athlete-portal"
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 whitespace-nowrap"
            >
              My Athlete Dashboard →
            </Link>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search athletes by name, locality..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Sports</option>
              {SCORING_SPORTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              <option value="Male">Men / Boys</option>
              <option value="Female">Women / Girls</option>
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              onClick={() => setVerifiedOnly(!verifiedOnly)}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border ${
                verifiedOnly
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              ✓ Verified
            </button>
            <button
              onClick={() => setShortlistedOnly(!shortlistedOnly)}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 ${
                shortlistedOnly
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> Shortlist
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            ))}
          </div>
        ) : displayedAthletes.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl">
            <p className="text-slate-400 text-sm">No public athlete profiles matched your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedAthletes.map((a) => {
              const primary = a.sportProfiles?.[0];
              const saved = isFollowed(a.id);
              const theme = getProfileTheme(a.profileTheme);
              const legend = getLegendAvatar(a.avatarPreset);
              return (
                <div
                  key={a.id}
                  style={{
                    background: theme.cardCss,
                    borderColor: theme.borderHex,
                  }}
                  className="group border hover:brightness-110 rounded-3xl p-6 transition-all flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/athletes/${a.shareSlug}`} className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          {a.photoUrl || (legend as any)?.imageUrl ? (
                            <img
                              src={a.photoUrl || (legend as any).imageUrl}
                              loading="lazy"
                              decoding="async"
                              alt={a.displayName}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              style={{ borderColor: theme.borderHex }}
                              className="w-14 h-14 rounded-2xl object-cover border-2 bg-slate-900"
                            />
                          ) : legend ? (
                            <div
                              style={{ background: legend.gradientCss }}
                              className="w-14 h-14 rounded-2xl border-2 border-white/30 flex flex-col items-center justify-center text-white shadow"
                            >
                              <span className="text-xs font-black leading-none">#{legend.jersey}</span>
                            </div>
                          ) : (
                            <div className="w-14 h-14 rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-slate-800 to-slate-950 grid place-items-center text-sm font-black text-emerald-300">
                              {String(a.displayName || 'SG').trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                            </div>
                          )}
                          {(a.jerseyNumber || legend) && (
                            <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-slate-950/90 border border-white/20 text-xs font-black text-amber-300">
                              #{a.jerseyNumber || legend?.jersey}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className={`font-black text-base text-white group-hover:${theme.accent} transition-colors truncate`}>
                            {a.displayName}
                          </h3>
                          <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" /> {a.playerRegion || `${a.locality ? `${a.locality}, ` : ''}${a.city}`}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {a.athleteCode && (
                              <span className="text-xs font-bold text-slate-400">{a.athleteCode}</span>
                            )}
                            {legend && (
                              <span className="text-xs font-bold text-amber-300 flex items-center gap-0.5">
                                <Flame className="w-2.5 h-2.5" /> {legend.nickname}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                      <button
                        onClick={() => toggleFollow({ id: a.id, type: 'athlete', label: a.displayName })}
                        title="Shortlist / Follow Athlete"
                        className={`p-2 rounded-xl border shrink-0 ${
                          saved
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-amber-300' : ''}`} />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <TrustBadge trust={a.trust} compact />
                      {a.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-black">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-950/60 text-slate-300 text-xs font-bold">
                          SELF-REPORTED
                        </span>
                      )}
                      {a.fitnessLevel && (
                        <span className={`px-2 py-0.5 rounded-full border text-xs font-bold ${theme.pill}`}>
                          {a.fitnessLevel}
                        </span>
                      )}
                      {a.sportProfiles?.map((sp: any) => (
                        <span key={sp.id} className="px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/30 text-xs font-bold">
                          {sp.sport} • {sp.playingRole}
                        </span>
                      ))}
                      {Array.isArray(a.interestedSports) &&
                        a.interestedSports
                          .filter((s: string) => !a.sportProfiles?.some((sp: any) => sp.sport === s))
                          .slice(0, 3)
                          .map((s: string) => (
                            <span key={s} className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${theme.pill}`}>
                              {s}
                            </span>
                          ))}
                    </div>

                    {a.playingMotto ? (
                      <p className="mt-3 text-xs italic text-slate-200/90 line-clamp-2 leading-relaxed">"{a.playingMotto}"</p>
                    ) : (
                      <p className="mt-3 text-xs text-slate-300 line-clamp-2 leading-relaxed">{a.bio}</p>
                    )}
                  </div>

                  {primary?.stats && (
                    <Link to={`/athletes/${a.shareSlug}`} className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
                      <div className="bg-slate-950 rounded-xl p-2">
                        <div className="text-xs text-slate-500 uppercase">Matches</div>
                        <div className="text-sm font-black text-white tabular-nums">{primary.stats.matches || 0}</div>
                      </div>
                      {primary.sport === 'Cricket' ? (
                        <>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-xs text-slate-500 uppercase">Runs</div>
                            <div className="text-sm font-black text-emerald-400 tabular-nums">{primary.stats.runs || 0}</div>
                          </div>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-xs text-slate-500 uppercase">Wickets</div>
                            <div className="text-sm font-black text-amber-400 tabular-nums">{primary.stats.wickets || 0}</div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-xs text-slate-500 uppercase">Wins / Pts</div>
                            <div className="text-sm font-black text-emerald-400 tabular-nums">
                              {primary.stats.wins ?? primary.stats.goals ?? primary.stats.raidPoints ?? 0}
                            </div>
                          </div>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-xs text-slate-500 uppercase">Exp</div>
                            <div className="text-sm font-black text-blue-400 tabular-nums">{primary.experienceYears}y</div>
                          </div>
                        </>
                      )}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800 pt-6">
            <p className="text-xs sm:text-sm text-slate-400">
              Showing page <span className="font-bold text-white">{pagination.page}</span> of{' '}
              <span className="font-bold text-white">{pagination.totalPages}</span> ({pagination.total} verified athletes)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => {
                  setPage((p) => Math.min(pagination.totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <QrPassportScannerModal
        isOpen={showQrScanner}
        onClose={() => setShowQrScanner(false)}
      />
    </div>
  );
};

export const AthleteProfilePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { isFollowed, toggleFollow } = usePreferences();
  const [athlete, setAthlete] = useState<any | null>(null);
  const [selectedSportIdx, setSelectedSportIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<AthleteSectionId>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showQrPass, setShowQrPass] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({ requestType: 'CORRECTION', targetField: '', details: '', evidenceUrl: '' });
  const [claimSent, setClaimSent] = useState(false);
  const [avatarReaction, setAvatarReaction] = useState<'idle' | 'wave' | 'celebrate' | 'powerup'>('idle');
  const [passportBusy, setPassportBusy] = useState(false);

  const triggerReaction = (kind: 'wave' | 'celebrate' | 'powerup') => {
    setAvatarReaction(kind);
    window.setTimeout(() => setAvatarReaction('idle'), 950);
  };

  const handleDownloadPassportPng = async () => {
    if (!athlete || passportBusy) return;
    setPassportBusy(true);
    try {
      const resolvedLegend = getLegendAvatar(athlete.avatarPreset);
      const isLibraryIcon = Boolean(resolvedLegend && (resolvedLegend as any)?.imageUrl && (!athlete.photoUrl || athlete.photoUrl === (resolvedLegend as any).imageUrl));
      const resolvedSrc = athlete.photoUrl || (resolvedLegend as any)?.imageUrl || null;
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        if (!resolvedSrc) return resolve(null);
        const im = new Image();
        im.crossOrigin = 'anonymous';
        const timer = window.setTimeout(() => resolve(null), 2500);
        im.onload = () => { window.clearTimeout(timer); resolve(im); };
        im.onerror = () => { window.clearTimeout(timer); resolve(null); };
        im.src = resolvedSrc;
      });
      const c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext('2d')!;

      // Full-canvas stadium gradient + diagonal speed rays (zero flat empty navy!)
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, '#0c2150');
      bg.addColorStop(0.45, '#07122b');
      bg.addColorStop(1, '#040c20');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);

      const spot = ctx.createRadialGradient(540, 410, 40, 540, 410, 560);
      spot.addColorStop(0, 'rgba(34,211,238,0.28)');
      spot.addColorStop(0.55, 'rgba(16,185,129,0.14)');
      spot.addColorStop(1, 'transparent');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, 1080, 950);

      ctx.save();
      ctx.strokeStyle = 'rgba(140,190,255,0.08)';
      ctx.lineWidth = 4;
      for (let x = -1350; x < 2430; x += 88) {
        ctx.beginPath();
        ctx.moveTo(x, 1350);
        ctx.lineTo(x + 680, 0);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(255,214,10,0.75)';
      ctx.lineWidth = 5;
      ctx.strokeRect(28, 28, 1024, 1294);

      // Top Brand Band (0-140px) with Diamond Spark Ghuru Eye mark
      ctx.fillStyle = 'rgba(6,11,25,0.82)';
      ctx.fillRect(30, 30, 1020, 108);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 700 40px Oswald, sans-serif';
      ctx.fillText('SPORTS', 120, 96);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('GHURU', 252, 96);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd60a';
      ctx.font = '800 24px Manrope, sans-serif';
      ctx.fillText('OFFICIAL ATHLETE PASSPORT', 1010, 92);

      // Mini Diamond Spark Eye emblem
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(56, 86); ctx.quadraticCurveTo(80, 56, 108, 62); ctx.quadraticCurveTo(86, 74, 56, 86);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(60, 88); ctx.quadraticCurveTo(84, 108, 104, 84); ctx.quadraticCurveTo(82, 92, 60, 88);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(81, 81, 8, 0, Math.PI * 2); ctx.fill();

      // LARGE Hero Avatar (r=185 -> 370px diameter, centered with gold rim!)
      const cx = 540, cy = 370, r = 185;
      if (img && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const sc = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
        ctx.drawImage(img, cx - (img.naturalWidth * sc) / 2, cy - (img.naturalHeight * sc) / 2, img.naturalWidth * sc, img.naturalHeight * sc);
        ctx.restore();
        ctx.strokeStyle = isLibraryIcon ? '#ffd60a' : '#34d399';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

        // STRICT RULE: "3D ICON" chip ONLY when a real library icon is chosen!
        if (isLibraryIcon) {
          ctx.fillStyle = '#ffd60a';
          ctx.fillRect(cx - 72, cy + r - 22, 144, 40);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#060b19';
          ctx.font = '800 22px Manrope, sans-serif';
          ctx.fillText('3D ICON', cx, cy + r + 6);
        }
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 8; ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#34d399';
        ctx.font = '700 128px Oswald, sans-serif';
        ctx.fillText(String(athlete.displayName || 'SG').trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase(), cx, cy + 44);
      }

      // Name & Role Hero
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 84px Oswald, sans-serif';
      ctx.fillText(String(athlete.displayName || 'ATHLETE').toUpperCase().slice(0, 18), 540, 650);
      ctx.fillStyle = '#34d399';
      ctx.font = '800 32px Manrope, sans-serif';
      const sportsLine = Array.isArray(athlete.interestedSports) && athlete.interestedSports.length
        ? athlete.interestedSports.join('  •  ').toUpperCase()
        : 'MULTI-SPORT ATHLETE';
      ctx.fillText(sportsLine.slice(0, 38), 540, 706);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 28px Manrope, sans-serif';
      ctx.fillText(`${athlete.ageCategory || 'Open'}  •  ${athlete.city || 'Chennai'}  •  ${athlete.careerStatus || 'ACTIVE'}`, 540, 754);

      // Filled 2x2 Stats Grid (fills 800-1120px — zero empty navy band!)
      const matchesCount = Number(athlete.matchHistory?.length || 0);
      const awardsCount = Number(athlete.achievements?.length || 0);
      const primaryStats = athlete.sportProfiles?.[0]?.stats || {};
      const statTiles: [string, string][] = [
        ['MATCHES', String(matchesCount || primaryStats.matches || '—')],
        ['AWARDS', String(awardsCount)],
        ['JERSEY', `#${athlete.jerseyNumber || '—'}`],
        ['STATUS', athlete.identityVerified ? 'VERIFIED' : 'ACTIVE'],
      ];
      statTiles.forEach(([label, val], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 84 + col * 468, y = 795 + row * 160;
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.fillRect(x, y, 444, 136);
        ctx.strokeStyle = i === 0 ? 'rgba(255,214,10,0.55)' : 'rgba(52,211,153,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, 444, 136);
        ctx.fillStyle = i === 0 ? '#ffd60a' : '#34d399';
        ctx.font = '700 58px Oswald, sans-serif';
        ctx.fillText(val, x + 222, y + 76);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 22px Manrope, sans-serif';
        ctx.fillText(label, x + 222, y + 114);
      });

      // Motto / Verified Strip
      ctx.fillStyle = 'rgba(255,214,10,0.12)';
      ctx.fillRect(84, 1130, 912, 74);
      ctx.strokeStyle = 'rgba(255,214,10,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(84, 1130, 912, 74);
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 27px Manrope, sans-serif';
      ctx.fillText(
        athlete.playingMotto ? `"${String(athlete.playingMotto).slice(0, 48)}"` : 'SHARE YOUR MOMENT  •  SPORTS GHURU',
        540,
        1177
      );

      // Footer Band
      ctx.fillStyle = '#ffd60a';
      ctx.font = '800 28px Manrope, sans-serif';
      ctx.fillText('VERIFIED BY SPORTS GHURU  •  @SPORTSGHURU', 540, 1272);

      c.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sg-passport-${athlete.slug || athlete.id}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, 'image/png');
    } finally {
      setPassportBusy(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/athletes/${slug}`);
        if (res.data.success) setAthlete(res.data.data);
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Unable to load athlete profile');
      } finally {
        setLoading(false);
      }
    };
    if (slug) load();
  }, [slug]);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/athletes/${athlete.id}/claim-or-report`, claimForm);
      setClaimSent(true);
      setTimeout(() => {
        setShowClaimModal(false);
        setClaimSent(false);
        setClaimForm({ requestType: 'CORRECTION', targetField: '', details: '', evidenceUrl: '' });
      }, 1500);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to submit request');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading Athlete Universe profile...
      </div>
    );
  }

  if (error || !athlete) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-center px-4">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-xl font-black text-white">{error || 'Profile Not Found'}</h2>
        <Link to="/athletes" className="mt-4 text-xs font-bold text-emerald-400 hover:underline">
          ← Back to Athletes Directory
        </Link>
      </div>
    );
  }

  const activeSport = athlete.sportProfiles?.[selectedSportIdx];
  const stats = activeSport?.stats || {};
  const heroTheme = getProfileTheme(athlete.profileTheme);
  const heroLegend = getLegendAvatar(athlete.avatarPreset);
  const provenance = athlete.statsProvenance || {
    verifiedMatchCount: (athlete.matchHistory || []).filter((m: any) => m.isVerified).length,
    recordedMatchCount: (athlete.matchHistory || []).length,
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/athletes" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4" /> Back to Athletes
          </Link>
          <Link to="/athletes/compare" className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1">
            <GitCompare className="w-3.5 h-3.5" /> Compare in Studio →
          </Link>
        </div>

        {/* 3.1 CINEMATIC PROFILE HERO */}
        <div
          style={{
            background: heroTheme.cardCss,
            borderColor: heroTheme.borderHex,
          }}
          className="border rounded-3xl overflow-hidden shadow-2xl"
        >
          <div className="relative h-36 sm:h-48 w-full overflow-hidden">
            <img
              src={athlete.coverImageUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1400&q=80'}
              alt="Cover"
              className="w-full h-full object-cover opacity-45" loading="lazy" decoding="async" />
            <div className="absolute inset-0 sg-hero-scrim" aria-hidden="true" />
            <div className="absolute top-3 left-4 flex flex-wrap gap-2">
              {athlete.athleteCode && (
                <span className="px-2.5 py-0.5 rounded-md bg-slate-950/90 border border-slate-700 text-xs font-black text-slate-200">
                  ID: {athlete.athleteCode}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-xs font-black text-emerald-300">
                {athlete.careerStatus || 'ACTIVE'}
              </span>
              {(athlete.jerseyNumber || heroLegend) && (
                <span className={`px-2.5 py-0.5 rounded-md border text-xs font-black ${heroTheme.pill}`}>
                  JERSEY #{athlete.jerseyNumber || heroLegend?.jersey}
                </span>
              )}
            </div>
          </div>

          <div className="px-5 sm:px-8 pb-6 -mt-12 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 sg-hero-rise">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="relative shrink-0 flex flex-col items-center">
                <div
                  className={`relative transition-transform duration-300 ${
                    avatarReaction === 'celebrate'
                      ? 'scale-110 -translate-y-2'
                      : avatarReaction === 'wave'
                        ? 'rotate-6 scale-105'
                        : avatarReaction === 'powerup'
                          ? 'scale-105'
                          : ''
                  }`}
                >
                  {avatarReaction !== 'idle' && (
                    <span
                      className={`absolute -inset-2 rounded-3xl blur-lg opacity-75 pointer-events-none ${
                        avatarReaction === 'powerup'
                          ? 'bg-cyan-400'
                          : avatarReaction === 'celebrate'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                    />
                  )}
                  {athlete.photoUrl || (heroLegend as any)?.imageUrl ? (
                    <img
                      src={athlete.photoUrl || (heroLegend as any).imageUrl}
                      loading="lazy"
                      decoding="async"
                      alt={athlete.displayName}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-4 ${heroTheme.border} shadow-xl bg-slate-900`}
                    />
                  ) : heroLegend ? (
                    <div
                      style={{ background: heroLegend.gradientCss }}
                      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-white/30 shadow-xl flex flex-col items-center justify-center text-white p-2 text-center"
                    >
                      <span className="text-2xl font-black leading-none">#{heroLegend.jersey}</span>
                      <span className="text-xs font-extrabold uppercase tracking-wider mt-1">{heroLegend.badge}</span>
                    </div>
                  ) : (
                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-emerald-500/50 bg-gradient-to-br from-slate-800 to-slate-950 shadow-xl grid place-items-center text-2xl sm:text-3xl font-black text-emerald-300">
                      {String(athlete.displayName || 'SG').trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                    </div>
                  )}
                  {avatarReaction !== 'idle' && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-[#ffd60a] text-[#060b19] text-[10px] font-black shadow-lg sg-hero-rise">
                      {avatarReaction === 'wave' ? 'வணக்கம்! WAVE' : avatarReaction === 'celebrate' ? 'கொண்டாட்டம்!' : 'சக்தி அலை!'}
                    </div>
                  )}
                  {heroLegend && (
                    <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-950 border border-white/20 text-xs font-bold text-amber-300 flex items-center gap-1 shadow">
                      <Flame className="w-3 h-3 text-amber-400" /> {heroLegend.nickname}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-3">
                  {(['wave', 'celebrate', 'powerup'] as const).map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => triggerReaction(rk)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border transition ${
                        avatarReaction === rk
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900/90 text-slate-200 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      {rk === 'powerup' ? 'Aura' : rk}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-2xl sm:text-3xl font-black text-white">{athlete.displayName}</h1>
                  {athlete.identityVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-xs font-black">
                      <ShieldCheck className="w-3 h-3" /> IDENTITY VERIFIED
                    </span>
                  )}
                  <StatsProvenanceBadge
                    statsVerified={athlete.statsVerified}
                    recordedMatchCount={provenance.recordedMatchCount}
                    verifiedMatchCount={provenance.verifiedMatchCount}
                  />
                  <TrustBadge trust={athlete.trust || provenance.trust} />
                </div>
                <p className="text-xs text-slate-200">
                  {athlete.ageCategory} • {athlete.gender} • {athlete.playerRegion || `${athlete.locality ? `${athlete.locality}, ` : ''}${athlete.city}, ${athlete.country || 'India'}`}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {athlete.dominantSide && (
                    <span className="px-2 py-0.5 rounded-md bg-black/30 border border-white/10 text-xs font-semibold text-slate-200">
                      {athlete.dominantSide}
                    </span>
                  )}
                  {athlete.fitnessLevel && (
                    <span className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${heroTheme.pill}`}>
                      {athlete.fitnessLevel}
                    </span>
                  )}
                  {athlete.coachName && (
                    <span className="text-xs text-blue-300 font-semibold">Coach: {athlete.coachName}</span>
                  )}
                </div>
                {athlete.playingMotto && (
                  <p className="text-xs italic text-slate-200/90 mt-2">"{athlete.playingMotto}"</p>
                )}
                {Array.isArray(athlete.interestedSports) && athlete.interestedSports.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {athlete.interestedSports.map((sp: string) => (
                      <span key={sp} className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${heroTheme.pill}`}>
                        {sp}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => toggleFollow({ id: athlete.id, type: 'athlete', label: athlete.displayName })}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                  isFollowed(athlete.id)
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                }`}
              >
                {isFollowed(athlete.id) ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                {isFollowed(athlete.id) ? 'Following' : 'Follow'}
              </button>
              <button
                onClick={() => setShowQrPass(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
              >
                <QrCode className="w-3.5 h-3.5" /> QR Pass
              </button>
              <button
                type="button"
                disabled={passportBusy}
                onClick={handleDownloadPassportPng}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black disabled:opacity-60"
              >
                {passportBusy ? 'Preparing…' : 'Passport PNG'}
              </button>
              <button
                onClick={() => setShowClaimModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold"
              >
                <Flag className="w-3.5 h-3.5" /> Claim / Report
              </button>
            </div>
          </div>

          {/* Summary Chips + Share Bar */}
          <div className="px-5 sm:px-8 py-4 border-t border-slate-800/80 bg-slate-950/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 font-bold text-white">
                🏅 {athlete.achievements?.length || 0} Vault Awards
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 font-bold text-emerald-400">
                📊 {stats.matches || 0} Appearances
              </span>
              {athlete.badges?.slice(0, 3).map((b: string) => (
                <span key={b} className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 font-bold text-amber-300">
                  {b}
                </span>
              ))}
            </div>
            <ShareBar
              title={`${athlete.displayName} — Sports Ghuru Athlete Universe`}
              text={`${athlete.ageCategory} • ${athlete.sportProfiles?.map((s: any) => s.sport).join(', ')}`}
            />
          </div>
        </div>

        {/* Sport Switcher */}
        {athlete.sportProfiles?.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {athlete.sportProfiles.map((sp: any, idx: number) => (
              <button
                key={sp.id}
                onClick={() => setSelectedSportIdx(idx)}
                className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap ${
                  selectedSportIdx === idx
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-300 border border-slate-800'
                }`}
              >
                {sp.sport} ({sp.playingRole})
              </button>
            ))}
          </div>
        )}

        {/* 12-SECTION ATHLETE UNIVERSE NAVIGATION */}
        <div className="space-y-2">
          {/* Mobile Section Quick Selector */}
          <div className="sm:hidden">
            <select
              aria-label="Athlete profile section"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as AthleteSectionId)}
              className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs font-black text-white focus:outline-none focus:border-emerald-500"
            >
              {ATHLETE_UNIVERSE_SECTIONS.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
          </div>

          {/* Scrollable 12-Section Pill Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 border-b border-slate-800">
            {ATHLETE_UNIVERSE_SECTIONS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                    activeTab === tab.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <AthleteUniverseSectionView
          athlete={athlete}
          activeTab={activeTab}
          activeSport={activeSport}
          onSelectSportIdx={setSelectedSportIdx}
          onOpenQrPass={() => setShowQrPass(true)}
        />
      </div>

      <VerificationPassModal
        isOpen={showQrPass}
        onClose={() => setShowQrPass(false)}
        passType="ATHLETE"
        title={athlete.displayName}
        subtitle={`${athlete.athleteCode || ''} • ${athlete.ageCategory} • ${athlete.city}`}
        codeValue={`${window.location.origin}/athletes/${athlete.shareSlug}`}
        badgeText={athlete.identityVerified ? 'IDENTITY VERIFIED ATHLETE' : 'SPORTS GHURU ATHLETE PASS'}
      />

      <Modal isOpen={showClaimModal} onClose={() => setShowClaimModal(false)} title="Claim Profile / Report Correction">
        {claimSent ? (
          <div className="py-6 text-center text-emerald-400 font-bold text-sm">
            Request submitted for Sports Ghuru editorial review!
          </div>
        ) : (
          <form onSubmit={handleClaimSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Request Type</label>
              <select
                value={claimForm.requestType}
                onChange={(e) => setClaimForm({ ...claimForm, requestType: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="CORRECTION">Stat / Info Correction</option>
                <option value="CLAIM">Claim Profile Ownership</option>
                <option value="REPORT">Report Issue / Duplicate</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Target Field / Section</label>
              <input
                type="text"
                value={claimForm.targetField}
                onChange={(e) => setClaimForm({ ...claimForm, targetField: e.target.value })}
                placeholder="e.g. Career Runs, Identity, Achievement"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Details *</label>
              <textarea
                rows={3}
                required
                value={claimForm.details}
                onChange={(e) => setClaimForm({ ...claimForm, details: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <button type="submit" className="w-full py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">
              Submit for Review
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
