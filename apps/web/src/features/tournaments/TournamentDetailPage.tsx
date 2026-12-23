import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Gavel,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Sparkles,
  Table2,
  Trophy,
  Users,
} from 'lucide-react';
import { getTournamentSportConfig } from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { Modal } from '../../components/common/Modal.js';
import { CheckInQr } from '../../components/common/CheckInQr.js';
import { useAuth } from '../../context/AuthContext.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { useSeo } from '../../lib/seo.js';
import { openRazorpayCheckout } from '../../lib/razorpay.js';
import { TeamBadge } from '../../components/ui/TeamBadge.js';
import { TournamentLogoBadge } from '../../components/tournaments/TournamentLogoStudio.js';
import { RoadToFinaleBracket } from '../../components/tournaments/RoadToFinaleBracket.js';
import { TournamentStatsPanel } from '../../components/tournaments/TournamentStatsPanel.js';
import {
  PosterTemplate,
  TournamentPosterStudio,
} from '../../components/tournaments/TournamentPosterStudio.js';
import { TournamentCelebrationAndMemories } from '../../components/tournaments/TournamentCelebrationAndMemories.js';
import { MatchStatus } from '../../components/ui/MatchStatus.js';
import {
  PrimaryActionButton,
  QuietActionButton,
  RescueCard,
  RescueSection,
  VerifiedTick,
} from '../../components/ui/RescuePrimitives.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.js';

type PrimaryTab = 'matches' | 'bracket' | 'stats' | 'more';
type MoreSection = 'menu' | 'standings' | 'teams' | 'rules' | 'memories' | 'info';

export const TournamentDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { language, updatePreferences } = usePreferences();

  const [tournament, setTournament] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Register Modal
  const [registerModalOpen, setRegisterModalOpen] = useState<boolean>(false);
  const [teamOrParticipantName, setTeamOrParticipantName] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [phone, setPhone] = useState<string>(user?.phone || '');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [registerSuccess, setRegisterSuccess] = useState<boolean>(false);
  const [registerLoading, setRegisterLoading] = useState<boolean>(false);
  const [lastRegistration, setLastRegistration] = useState<any | null>(null);
  const [payingFee, setPayingFee] = useState<boolean>(false);
  const [payError, setPayError] = useState<string>('');

  const [sponsorRows, setSponsorRows] = useState<any[]>([]);
  const [sponsorMsg, setSponsorMsg] = useState<string>('');
  const [publicRules, setPublicRules] = useState<any[]>([]);
  const [publicStages, setPublicStages] = useState<any[]>([]);
  const [formatSummary, setFormatSummary] = useState<{ summaryEn: string; summaryTa: string } | null>(
    null
  );
  const [rulesAcked, setRulesAcked] = useState<boolean>(false);

  // Strictly 4 primary tabs + clean More sub-views
  const [activeTab, setActiveTab] = useState<PrimaryTab>('matches');
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');
  const [fixtureFilter, setFixtureFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'COMPLETED'>(
    'ALL'
  );
  const [showStandingsTableMobile, setShowStandingsTableMobile] = useState(false);

  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [posterOpen, setPosterOpen] = useState<boolean>(false);
  const [posterTemplate, setPosterTemplate] = useState<PosterTemplate>('ANNOUNCEMENT');

  const fetchTournament = async () => {
    setLoading((prev) => (tournament ? prev : true));
    try {
      const res = await api.get(`/tournaments/${slug}`);
      if (res.data.success) {
        const t = res.data.data;
        setTournament(t);
        setSponsorRows(Array.isArray(t.sponsors) ? t.sponsors.map((s: any) => ({ ...s })) : []);
        if (t.categories?.length > 0 && !category) {
          setCategory(t.categories[0]);
        }
        try {
          const followed = JSON.parse(localStorage.getItem('sg_followed_tournaments') || '[]');
          setIsFollowing(Array.isArray(followed) && followed.includes(t.id));
        } catch {}
        if (t.id) {
          Promise.all([
            api.get(`/tournament-os/${t.id}/rules`).catch(() => null),
            api.get(`/tournament-os/${t.id}/stages`).catch(() => null),
            api.get(`/tournament-os/${t.id}/summary`).catch(() => null),
          ]).then(([rRes, stRes, sumRes]) => {
            if (rRes?.data?.success) {
              setPublicRules((rRes.data.data || []).filter((r: any) => r.isApproved === true));
            }
            if (stRes?.data?.success) setPublicStages(stRes.data.data || []);
            if (sumRes?.data?.success) setFormatSummary(sumRes.data.data || null);
          });
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Tournament not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) void fetchTournament();
  }, [slug]);

  useEffect(() => {
    if (!tournament?.id) return;
    const base = String(api.defaults.baseURL || '/api/v1').replace(/\/$/, '');
    const es = new EventSource(`${base}/tournament-os/${tournament.id}/stream`);
    es.onopen = () => setSseConnected(true);
    es.onmessage = () => {
      void fetchTournament();
    };
    es.onerror = () => setSseConnected(false);
    return () => es.close();
  }, [tournament?.id]);

  useSeo(
    tournament
      ? {
          title: tournament.title,
          description: (
            tournament.description ||
            `${tournament.sport || 'Sports'} tournament in ${tournament.city || 'Chennai'} — fixtures, draws and registrations.`
          ).slice(0, 160),
        }
      : null
  );

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament) return;

    setRegisterLoading(true);
    try {
      const res = await api.post('/tournaments/register', {
        tournamentId: tournament.id,
        teamOrParticipantName,
        category,
        contactPhone: phone,
        contactEmail: email,
      });

      if (res.data.success) {
        setRegisterSuccess(true);
        setLastRegistration(res.data.data);
        setTournament({
          ...tournament,
          registeredCount: tournament.registeredCount + 1,
        });
      }
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to register. Please check input.');
    } finally {
      setRegisterLoading(false);
    }
  };

  const handlePayEntryFee = async () => {
    if (!lastRegistration || !tournament) return;
    setPayingFee(true);
    setPayError('');
    try {
      const orderRes = await api.post(
        `/tournaments/registrations/${lastRegistration.id}/entry-fee/order`
      );
      if (!orderRes.data.success) throw new Error('Could not start payment');
      const order = orderRes.data.data;

      let paymentId: string;
      let signature: string | undefined;
      if (order.mode === 'mock') {
        paymentId = `pay_sim_${Date.now()}`;
      } else {
        const response = await openRazorpayCheckout({
          keyId: order.keyId,
          amount: order.amount,
          currency: order.currency,
          orderId: order.orderId,
          name: 'Sports Ghuru Tournaments',
          description: `${tournament.title} — entry fee`,
          prefillName: teamOrParticipantName,
          prefillEmail: email,
        });
        paymentId = response.razorpay_payment_id;
        signature = response.razorpay_signature;
      }

      const verifyRes = await api.post(
        `/tournaments/registrations/${lastRegistration.id}/entry-fee/verify`,
        {
          razorpayOrderId: order.orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        }
      );
      if (verifyRes.data.success) {
        setLastRegistration({
          ...lastRegistration,
          paymentStatus: 'PAID',
          razorpayPaymentId: paymentId,
        });
      } else {
        throw new Error('Payment verification failed');
      }
    } catch (err: any) {
      setPayError(
        err?.response?.data?.error?.message || err?.message || 'Payment failed. Please try again.'
      );
    } finally {
      setPayingFee(false);
    }
  };

  const handleSaveSponsors = async () => {
    if (!tournament) return;
    setSponsorMsg('');
    try {
      const clean = sponsorRows
        .map((s: any) => ({
          name: String(s.name || '').trim(),
          tier: String(s.tier || 'COMMUNITY').toUpperCase(),
          logoUrl: String(s.logoUrl || '').trim() || null,
          url: String(s.url || '').trim() || null,
        }))
        .filter((s) => s.name);
      const res = await api.patch(`/tournaments/${tournament.id}/sponsors`, { sponsors: clean });
      if (res.data.success) {
        setTournament({ ...tournament, sponsors: res.data.data.sponsors });
        setSponsorRows(res.data.data.sponsors);
        setSponsorMsg('Sponsors updated.');
      }
    } catch (err: any) {
      setSponsorMsg(err?.response?.data?.error?.message || 'Could not save sponsors.');
    }
  };

  if (loading) {
    return (
      <div className="sg-page py-8">
        <LoadingState label="Loading tournament..." />
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="sg-page py-8 space-y-4">
        <ErrorState message={error || 'Tournament not found'} />
        <Link to="/tournaments" className="sg-btn-secondary inline-flex">
          <ArrowLeft className="w-4 h-4" /> Back to Tournaments
        </Link>
      </div>
    );
  }

  const isTournamentManager = Boolean(
    user &&
      (user.id === tournament.organizerId ||
        user.role === 'SUPER_ADMIN' ||
        user.role === 'SPORTS_ADMIN')
  );

  const fixtures: any[] = Array.isArray(tournament.fixtures) ? tournament.fixtures : [];
  const liveMatches = fixtures.filter((f) => f.status === 'LIVE');
  const filteredFixtures = fixtures.filter(
    (fx) => fixtureFilter === 'ALL' || fx.status === fixtureFilter
  );
  const logoCfg = tournament.logoConfigJson
    ? (() => {
        try {
          return JSON.parse(tournament.logoConfigJson);
        } catch {
          return null;
        }
      })()
    : null;
  const prizeSummary =
    tournament.prizes?.winnerPrize || tournament.prizePool || 'Official Trophy';

  const selectTab = (tab: PrimaryTab) => {
    setActiveTab(tab);
    if (tab === 'more') setMoreSection('menu');
  };

  return (
    <div className="sg-page py-4 sm:py-6 pb-16 space-y-6" style={{ color: 'var(--ink)' }}>
      {/* Quiet Top Breadcrumb */}
      <div>
        <Link
          to="/tournaments"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-semibold"
          style={{ color: 'var(--muted)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Tournaments</span>
        </Link>
      </div>

      {/* HERO BAND */}
      <section className="sg-hero-band rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-white space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <TournamentLogoBadge
              logoUrl={tournament.logoUrl}
              logoConfig={logoCfg}
              title={tournament.title}
              sport={tournament.sport}
              size={56}
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 text-[13px] font-bold text-emerald-300">
                <span>{tournament.sport}</span>
                {sseConnected && (
                  <span className="inline-flex items-center gap-1 text-[12px] text-white/80">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live feed
                  </span>
                )}
              </div>
              <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-tight tracking-tight break-words">
                {language === 'ta' && tournament.nameTa ? tournament.nameTa : tournament.title}
              </h1>
              {tournament.nameTa && (
                <p className="text-[14px] font-semibold text-white/80 truncate">
                  {language === 'ta' ? tournament.title : tournament.nameTa}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => updatePreferences({ language: language === 'en' ? 'ta' : 'en' })}
            className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[13px] font-bold text-white"
          >
            {language === 'en' ? 'தமிழ்' : 'English'}
          </button>
        </div>

        {/* Venue, Dates & Organiser */}
        <div className="space-y-1.5 text-[14px] text-white/85">
          <p className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="truncate">
              {tournament.venue}
              {tournament.city ? `, ${tournament.city}` : ''}
            </span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              {tournament.startDate} → {tournament.endDate}
            </span>
          </p>
          <p className="flex items-center gap-1.5 text-[13px] text-white/75 pt-0.5">
            <span>
              Organised by <strong className="text-white">{tournament.organizerName}</strong>
            </span>
            {tournament.creatorVerified && <VerifiedTick label="Verified Organiser" />}
          </p>
        </div>

        {/* Two Clean Facts: Entry Fee + Winner Prize */}
        <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/15">
          <div>
            <p className="text-[12px] font-semibold text-white/65 uppercase tracking-wider">
              Entry Fee
            </p>
            <p className="text-[17px] font-extrabold tabular-nums">
              {tournament.entryFeeInr === 0 ? 'Free' : `₹${tournament.entryFeeInr}`}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-white/65 uppercase tracking-wider">
              Winner Prize
            </p>
            <p className="text-[17px] font-extrabold truncate">{prizeSummary}</p>
          </div>
        </div>

        {/* Share + Follow Quiet Actions */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => {
              const next = !isFollowing;
              setIsFollowing(next);
              try {
                const prevList = JSON.parse(localStorage.getItem('sg_followed_tournaments') || '[]');
                const updated = next
                  ? Array.from(new Set([...(Array.isArray(prevList) ? prevList : []), tournament.id]))
                  : (Array.isArray(prevList) ? prevList : []).filter(
                      (id: string) => id !== tournament.id
                    );
                localStorage.setItem('sg_followed_tournaments', JSON.stringify(updated));
              } catch {}
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[13px] font-bold text-white inline-flex items-center gap-1.5 shrink-0"
          >
            {isFollowing ? <BellRing className="w-4 h-4 text-emerald-300" /> : <Bell className="w-4 h-4" />}
            <span>{isFollowing ? 'Following' : 'Follow'}</span>
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              language === 'ta'
                ? `🏆 ${tournament.nameTa || tournament.title} (${tournament.sport}) — நேரலை ஸ்கோர் & அட்டவணை:\n${window.location.href}`
                : `🏆 ${tournament.title} (${tournament.sport}) — Live scores, bracket & stats on Sports Ghuru:\n${window.location.href}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[13px] font-bold text-white inline-flex items-center gap-1.5 shrink-0"
          >
            <MessageCircle className="w-4 h-4 text-emerald-300" />
            <span>Share</span>
          </a>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href).catch(() => {});
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 2000);
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[13px] font-bold text-white inline-flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-4 h-4" />
            <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPosterTemplate(tournament.celebration ? 'CHAMPION' : 'ANNOUNCEMENT');
              setPosterOpen(true);
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[13px] font-bold text-white inline-flex items-center gap-1.5 shrink-0"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Posters &amp; QR</span>
          </button>
        </div>
      </section>

      {/* LIVE SCORE CARD FIRST THING UNDER HERO */}
      {liveMatches.length > 0 && (
        <div className="space-y-3">
          {liveMatches.map((fx) => {
            const cardInner = (
              <RescueCard live className="space-y-3 hover:border-[#ef4444]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold" style={{ color: 'var(--muted)' }}>
                    {fx.roundName} · Match #{fx.matchNumber}
                  </span>
                  <MatchStatus status="LIVE" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[17px] font-semibold truncate">{fx.team1Name}</span>
                    <span className="text-[36px] sm:text-[44px] font-black tabular-nums leading-none shrink-0">
                      {fx.team1Score || '0'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[17px] font-semibold truncate">{fx.team2Name}</span>
                    <span className="text-[36px] sm:text-[44px] font-black tabular-nums leading-none shrink-0">
                      {fx.team2Score || '0'}
                    </span>
                  </div>
                </div>

                <div
                  className="pt-2 border-t flex items-center justify-between text-[14px] font-bold text-[#047857] dark:text-emerald-400"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span>Tap to open Live Match Centre</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </RescueCard>
            );

            return fx.scoringMatchId ? (
              <Link key={fx.id} to={`/matches/${fx.scoringMatchId}`} className="block">
                {cardInner}
              </Link>
            ) : (
              <button
                key={fx.id}
                type="button"
                onClick={() => selectTab('matches')}
                className="block w-full text-left"
              >
                {cardInner}
              </button>
            );
          })}
        </div>
      )}

      {/* STRICTLY 4 TABS ONLY — Matches, Bracket, Stats, More */}
      <nav
        aria-label="Tournament sections"
        className="grid grid-cols-4 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        {(
          [
            { id: 'matches', label: 'Matches' },
            { id: 'bracket', label: 'Bracket' },
            { id: 'stats', label: 'Stats' },
            { id: 'more', label: 'More' },
          ] as Array<{ id: PrimaryTab; label: string }>
        ).map((tb) => {
          const active = activeTab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => selectTab(tb.id)}
              className={`min-h-[48px] px-2 text-[15px] font-extrabold border-b-2 transition-colors ${
                active
                  ? 'border-[#047857] text-[#047857] dark:text-emerald-400'
                  : 'border-transparent'
              }`}
              style={!active ? { color: 'var(--muted)' } : undefined}
            >
              {tb.label}
            </button>
          );
        })}
      </nav>

      {/* ================= TAB 1: MATCHES ================= */}
      {activeTab === 'matches' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(['ALL', 'LIVE', 'SCHEDULED', 'COMPLETED'] as const).map((st) => {
              const active = fixtureFilter === st;
              const label =
                st === 'ALL'
                  ? `All (${fixtures.length})`
                  : st === 'LIVE'
                  ? 'Live'
                  : st === 'SCHEDULED'
                  ? 'Upcoming'
                  : 'Results';
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFixtureFilter(st)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-[14px] font-bold whitespace-nowrap shrink-0 transition ${
                    active ? 'bg-[#047857] text-white' : 'hover:bg-slate-500/10'
                  }`}
                  style={!active ? { color: 'var(--muted)' } : undefined}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {filteredFixtures.length === 0 ? (
            <EmptyState
              title="No matches found"
              description="Matches will appear here once fixtures are generated by the organiser."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFixtures.map((fx) => {
                const isLive = fx.status === 'LIVE';
                const subtitleParts = [fx.roundName, `M#${fx.matchNumber}`, fx.scheduledTime || fx.scheduledDate]
                  .filter(Boolean)
                  .join(' · ');
                const bottomLine = fx.winnerName
                  ? `Winner: ${fx.winnerName}${fx.mvpName ? ` · MVP: ${fx.mvpName}` : ''}`
                  : fx.groundOrCourt || fx.scheduledDate || 'Schedule confirmed';

                const card = (
                  <RescueCard live={isLive} className="space-y-3 h-full flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--muted)' }}>
                          {subtitleParts}
                        </span>
                        <MatchStatus status={fx.status} />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <span
                            className={`text-[16px] truncate ${
                              fx.winnerName === fx.team1Name
                                ? 'font-extrabold text-[#047857] dark:text-emerald-400'
                                : 'font-semibold'
                            }`}
                          >
                            {fx.team1Name}
                          </span>
                          <span className="text-[32px] font-black tabular-nums leading-none shrink-0">
                            {fx.team1Score || '—'}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3">
                          <span
                            className={`text-[16px] truncate ${
                              fx.winnerName === fx.team2Name
                                ? 'font-extrabold text-[#047857] dark:text-emerald-400'
                                : 'font-semibold'
                            }`}
                          >
                            {fx.team2Name}
                          </span>
                          <span className="text-[32px] font-black tabular-nums leading-none shrink-0">
                            {fx.team2Score || '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="pt-2.5 border-t flex items-center justify-between gap-2 text-[13px]"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span className="truncate font-semibold" style={{ color: 'var(--muted)' }}>
                        {bottomLine}
                      </span>
                      {fx.scoringMatchId && (
                        <span className="font-bold text-[#047857] dark:text-emerald-400 shrink-0">
                          {isLive ? 'Live →' : 'Scorecard →'}
                        </span>
                      )}
                    </div>
                  </RescueCard>
                );

                return fx.scoringMatchId ? (
                  <Link key={fx.id} to={`/matches/${fx.scoringMatchId}`} className="block">
                    {card}
                  </Link>
                ) : (
                  <div key={fx.id}>{card}</div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: BRACKET ================= */}
      {activeTab === 'bracket' && (
        <RoadToFinaleBracket
          tournament={tournament}
          fixtures={fixtures}
          teams={tournament.teams || []}
          standings={tournament.standings || []}
          language={language}
        />
      )}

      {/* ================= TAB 3: STATS ================= */}
      {activeTab === 'stats' && (
        <TournamentStatsPanel
          tournamentId={tournament.id}
          sport={tournament.sport}
          stages={publicStages}
          teams={tournament.teams || []}
          language={language}
          canRebuild={isTournamentManager}
        />
      )}

      {/* ================= TAB 4: MORE ================= */}
      {activeTab === 'more' && (
        <div className="space-y-6">
          {moreSection !== 'menu' && (
            <QuietActionButton type="button" onClick={() => setMoreSection('menu')}>
              <ArrowLeft className="w-4 h-4" /> Back to More
            </QuietActionButton>
          )}

          {moreSection === 'menu' && (
            <div className="space-y-6">
              {tournament.registrationOpen !== false && (
                <PrimaryActionButton
                  type="button"
                  onClick={() => {
                    setRegisterSuccess(false);
                    setLastRegistration(null);
                    setPayError('');
                    setRegisterModalOpen(true);
                  }}
                >
                  Register Team / Athlete
                </PrimaryActionButton>
              )}

              <RescueCard>
                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {[
                    {
                      id: 'standings' as const,
                      title: 'Standings',
                      desc: `${tournament.standings?.length || 0} ranked team(s) · Points & tie-breakers`,
                    },
                    {
                      id: 'teams' as const,
                      title: `Teams (${tournament.teams?.length || 0})`,
                      desc: 'Confirmed rosters, captains & squads',
                    },
                    {
                      id: 'rules' as const,
                      title: `Rules (${publicRules.length || 1})`,
                      desc: 'Official handbook in English & தமிழ்',
                    },
                    {
                      id: 'memories' as const,
                      title: 'Memories & Champion',
                      desc: 'Match photos, awards & champion celebration',
                    },
                    {
                      id: 'info' as const,
                      title: 'Info, Prizes & Sponsors',
                      desc: 'Format summary, venue details, sponsors & player auction',
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMoreSection(item.id)}
                      className="w-full py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left min-h-[56px]"
                    >
                      <div className="min-w-0">
                        <p className="text-[16px] font-bold">{item.title}</p>
                        <p className="sg-helper truncate">{item.desc}</p>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>
                  ))}
                </div>
              </RescueCard>
            </div>
          )}

          {/* SUB-VIEW: STANDINGS (Ranked List Mobile + Full Table Behind Toggle/Desktop) */}
          {moreSection === 'standings' && (
            <RescueSection
              title="Points Table & Standings"
              helper={`Win = ${tournament.pointsForWin ?? 3} pts · Draw = ${
                tournament.pointsForDraw ?? 1
              } · Tie-break: ${getTournamentSportConfig(tournament.sport).standingsTieBreaker.replace(
                /_/g,
                ' '
              )}`}
            >
              {!Array.isArray(tournament.standings) || tournament.standings.length === 0 ? (
                <EmptyState
                  title="No standings yet"
                  description="Standings appear automatically once group or league matches finish."
                />
              ) : (
                <div className="space-y-4">
                  {!showStandingsTableMobile && (
                    <RescueCard className="sm:hidden">
                      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {tournament.standings.map((s: any, idx: number) => (
                          <div
                            key={s.id}
                            className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-7 text-center text-[15px] font-black tabular-nums shrink-0 ${
                                  idx === 0 ? 'text-[#047857] dark:text-emerald-400' : ''
                                }`}
                                style={idx > 0 ? { color: 'var(--muted)' } : undefined}
                              >
                                #{idx + 1}
                              </span>
                              <TeamBadge
                                name={s.teamName}
                                logoUrl={tournament.teams?.find((t: any) => t.nameEn?.toLowerCase() === s.teamName?.toLowerCase())?.logoUrl}
                                themeColor={tournament.teams?.find((t: any) => t.nameEn?.toLowerCase() === s.teamName?.toLowerCase())?.jerseyColor}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="text-[16px] font-bold truncate">{s.teamName}</p>
                                <p className="sg-helper truncate">
                                  {s.played}P · {s.won}W · {s.lost}L · Diff {s.nrrOrDiff || '0.00'}
                                </p>
                              </div>
                            </div>
                            <span className="text-[24px] font-black tabular-nums shrink-0">
                              {s.points}
                            </span>
                          </div>
                        ))}
                      </div>
                    </RescueCard>
                  )}

                  <div className="sm:hidden">
                    <QuietActionButton
                      type="button"
                      onClick={() => setShowStandingsTableMobile((v) => !v)}
                    >
                      <Table2 className="w-4 h-4 text-[#047857]" />
                      <span>{showStandingsTableMobile ? 'Show ranked list' : 'View full table'}</span>
                    </QuietActionButton>
                  </div>

                  <div className={showStandingsTableMobile ? 'block' : 'hidden sm:block'}>
                    <RescueCard className="overflow-x-auto p-0 sm:p-0">
                      <table className="w-full text-left text-[14px]">
                        <thead
                          className="text-[12px] font-bold uppercase border-b"
                          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                        >
                          <tr>
                            <th className="px-4 py-3">#</th>
                            <th className="px-4 py-3">Team</th>
                            <th className="px-3 py-3">P</th>
                            <th className="px-3 py-3">W</th>
                            <th className="px-3 py-3">L</th>
                            <th className="px-3 py-3">Diff</th>
                            <th className="px-4 py-3 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                          {tournament.standings.map((s: any, idx: number) => (
                            <tr key={s.id}>
                              <td className="px-4 py-3 font-black tabular-nums">{idx + 1}</td>
                              <td className="px-4 py-3 font-bold">
                                <div className="flex items-center gap-2">
                                  <TeamBadge
                                    name={s.teamName}
                                    logoUrl={tournament.teams?.find((t: any) => t.nameEn?.toLowerCase() === s.teamName?.toLowerCase())?.logoUrl}
                                    themeColor={tournament.teams?.find((t: any) => t.nameEn?.toLowerCase() === s.teamName?.toLowerCase())?.jerseyColor}
                                    size="xs"
                                  />
                                  <span>{s.teamName}</span>
                                </div>
                              </td>
                              <td className="px-3 py-3 tabular-nums">{s.played}</td>
                              <td className="px-3 py-3 font-bold text-[#047857] dark:text-emerald-400 tabular-nums">
                                {s.won}
                              </td>
                              <td className="px-3 py-3 tabular-nums">{s.lost}</td>
                              <td className="px-3 py-3 tabular-nums">{s.nrrOrDiff || '0.00'}</td>
                              <td className="px-4 py-3 text-right font-black text-[16px] tabular-nums">
                                {s.points}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </RescueCard>
                  </div>
                </div>
              )}
            </RescueSection>
          )}

          {/* SUB-VIEW: TEAMS */}
          {moreSection === 'teams' && (
            <RescueSection title={`Participating Teams (${tournament.teams?.length || 0})`}>
              {!Array.isArray(tournament.teams) || tournament.teams.length === 0 ? (
                <EmptyState
                  title="No teams listed yet"
                  description="Squads appear here once added by the organiser."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tournament.teams.map((tm: any, idx: number) => (
                    <RescueCard key={tm.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl text-white font-black text-[14px] flex items-center justify-center shrink-0"
                            style={{ backgroundColor: tm.jerseyColor || '#047857' }}
                          >
                            {tm.seedNumber || idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[16px] font-bold truncate">
                              {language === 'ta' && tm.nameTa ? tm.nameTa : tm.nameEn}
                            </p>
                            <p className="sg-helper truncate">
                              {tm.locality || tournament.city}
                              {tm.captainName ? ` · Cap: ${tm.captainName}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-[12px] font-bold" style={{ color: 'var(--muted)' }}>
                          {tm.registrationStatus}
                        </span>
                      </div>

                      {Array.isArray(tm.squad) && tm.squad.length > 0 && (
                        <p className="sg-helper pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                          {tm.squad
                            .map((p: any, pIdx: number) => `#${p.jerseyNumber || pIdx + 1} ${p.playerName}`)
                            .join(' · ')}
                        </p>
                      )}
                    </RescueCard>
                  ))}
                </div>
              )}
            </RescueSection>
          )}

          {/* SUB-VIEW: RULES */}
          {moreSection === 'rules' && (
            <RescueSection title="Official Tournament Rules">
              {publicRules.length > 0 ? (
                <RescueCard className="space-y-4">
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {publicRules.map((r: any, idx: number) => (
                      <div key={r.id || idx} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                        <span className="text-[13px] font-black text-[#047857] dark:text-emerald-400 shrink-0 mt-0.5">
                          {idx + 1}.
                        </span>
                        <div className="space-y-1 min-w-0">
                          <p className="text-[15px] font-semibold leading-snug">
                            {language === 'ta' && r.textTa ? r.textTa : r.textEn}
                          </p>
                          {r.noticeAttachmentUrl && (
                            <a
                              href={r.noticeAttachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block text-[13px] font-bold text-[#047857] dark:text-emerald-400 underline"
                            >
                              View Official Notice Sheet →
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {user && (
                    <div
                      className="pt-3 border-t flex items-center justify-between gap-3 flex-wrap"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span className="sg-helper">
                        Captains &amp; players: confirm you have read the rules.
                      </span>
                      <QuietActionButton
                        type="button"
                        disabled={rulesAcked}
                        onClick={async () => {
                          try {
                            await api.post(`/tournament-os/${tournament.id}/rules/ack`, {});
                            setRulesAcked(true);
                          } catch {}
                        }}
                      >
                        {rulesAcked ? 'Rules Acknowledged ✓' : 'Mark Rules Read'}
                      </QuietActionButton>
                    </div>
                  )}
                </RescueCard>
              ) : tournament.rules ? (
                <RescueCard>
                  <p className="sg-body whitespace-pre-line">{tournament.rules}</p>
                </RescueCard>
              ) : (
                <EmptyState
                  title="Standard Sport Rules Apply"
                  description="No custom ground notice has been published for this event."
                />
              )}
            </RescueSection>
          )}

          {/* SUB-VIEW: MEMORIES */}
          {moreSection === 'memories' && (
            <TournamentCelebrationAndMemories
              tournament={tournament}
              isTournamentManager={Boolean(isTournamentManager)}
              canUploadMedia={Boolean(
                isTournamentManager ||
                  (user &&
                    Array.isArray(tournament?.scorers) &&
                    tournament.scorers.some(
                      (sc: any) => sc.userId === user.id && sc.status === 'ACTIVE'
                    ))
              )}
              language={language}
              onOpenPoster={(tpl) => {
                setPosterTemplate(tpl);
                setPosterOpen(true);
              }}
              onRefresh={fetchTournament}
            />
          )}

          {/* SUB-VIEW: INFO, PRIZES & SPONSORS */}
          {moreSection === 'info' && (
            <div className="space-y-6">
              {formatSummary && (
                <RescueCard>
                  <p className="text-[12px] font-bold uppercase tracking-wider text-[#047857] dark:text-emerald-400">
                    {language === 'ta' ? 'போட்டி வடிவமைப்பு' : 'Format Summary'}
                  </p>
                  <p className="text-[15px] font-bold mt-1">
                    {language === 'ta' ? formatSummary.summaryTa : formatSummary.summaryEn}
                  </p>
                </RescueCard>
              )}

              {publicStages
                .filter((s) => s.shortenedReason)
                .map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-[14px]"
                  >
                    <strong>{s.name} Notice:</strong> {s.shortenedReason}
                  </div>
                ))}

              <RescueSection title="About This Tournament">
                <p className="sg-body leading-relaxed">{tournament.description}</p>
                <div className="grid grid-cols-2 gap-3 pt-2 text-[14px]">
                  <div>
                    <p className="sg-helper">Registration Deadline</p>
                    <p className="font-bold">{tournament.registrationDeadline}</p>
                  </div>
                  <div>
                    <p className="sg-helper">Entries</p>
                    <p className="font-bold tabular-nums">
                      {tournament.registeredCount} / {tournament.maxParticipants}
                    </p>
                  </div>
                </div>
              </RescueSection>

              {tournament.prizes &&
                (tournament.prizes.winnerPrize ||
                  tournament.prizes.runnerUpPrize ||
                  tournament.prizes.mvpPrize) && (
                  <RescueSection title="Prizes">
                    <RescueCard>
                      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {tournament.prizes.winnerPrize && (
                          <div className="py-2.5 first:pt-0 flex items-center justify-between gap-3">
                            <span className="sg-helper">Winner</span>
                            <span className="font-extrabold">{tournament.prizes.winnerPrize}</span>
                          </div>
                        )}
                        {tournament.prizes.runnerUpPrize && (
                          <div className="py-2.5 flex items-center justify-between gap-3">
                            <span className="sg-helper">Runner-Up</span>
                            <span className="font-extrabold">{tournament.prizes.runnerUpPrize}</span>
                          </div>
                        )}
                        {tournament.prizes.mvpPrize && (
                          <div className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
                            <span className="sg-helper">Best Player / MVP</span>
                            <span className="font-extrabold">{tournament.prizes.mvpPrize}</span>
                          </div>
                        )}
                      </div>
                    </RescueCard>
                  </RescueSection>
                )}

              {(tournament.sponsors?.length > 0 || isTournamentManager) && (
                <RescueSection title="Official Sponsors">
                  {tournament.sponsors?.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {tournament.sponsors.map((s: any, i: number) => (
                        <RescueCard key={i} className="text-center space-y-1">
                          {s.logoUrl && /^https?:\/\//i.test(s.logoUrl) ? (
                            <img
                              src={s.logoUrl}
                              alt={s.name}
                              className="h-10 mx-auto object-contain bg-white rounded-lg px-2 py-1"
                              loading="lazy"
                            />
                          ) : (
                            <p className="font-extrabold text-[15px]">{s.name}</p>
                          )}
                          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                            {s.tier}
                          </p>
                        </RescueCard>
                      ))}
                    </div>
                  )}

                  {isTournamentManager && (
                    <RescueCard className="space-y-3">
                      <p className="text-[14px] font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" /> Manage Sponsors
                      </p>
                      {sponsorRows.map((s: any, i: number) => (
                        <div key={i} className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                          <input
                            className="sg-input"
                            value={s.name || ''}
                            onChange={(e) =>
                              setSponsorRows((rows) =>
                                rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r))
                              )
                            }
                            placeholder="Sponsor name *"
                          />
                          <div className="flex gap-2">
                            <select
                              className="sg-input flex-1"
                              value={s.tier || 'COMMUNITY'}
                              onChange={(e) =>
                                setSponsorRows((rows) =>
                                  rows.map((r, j) => (j === i ? { ...r, tier: e.target.value } : r))
                                )
                              }
                            >
                              {['TITLE', 'PRESENTING', 'GOLD', 'SILVER', 'COMMUNITY'].map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <QuietActionButton
                              type="button"
                              className="text-rose-500"
                              onClick={() =>
                                setSponsorRows((rows) => rows.filter((_, j) => j !== i))
                              }
                            >
                              Remove
                            </QuietActionButton>
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        <QuietActionButton
                          type="button"
                          onClick={() =>
                            setSponsorRows((rows) => [
                              ...rows,
                              { name: '', tier: 'COMMUNITY', logoUrl: '', url: '' },
                            ])
                          }
                        >
                          + Add Sponsor
                        </QuietActionButton>
                        <QuietActionButton type="button" onClick={() => void handleSaveSponsors()}>
                          Save Sponsors
                        </QuietActionButton>
                      </div>
                      {sponsorMsg && <p className="sg-helper text-[#047857]">{sponsorMsg}</p>}
                    </RescueCard>
                  )}
                </RescueSection>
              )}

              <div className="space-y-3 pt-2">
                {tournament.registrationOpen !== false && (
                  <PrimaryActionButton
                    type="button"
                    onClick={() => {
                      setRegisterSuccess(false);
                      setLastRegistration(null);
                      setPayError('');
                      setRegisterModalOpen(true);
                    }}
                  >
                    <Users className="w-5 h-5" /> Register Team / Athlete
                  </PrimaryActionButton>
                )}

                <Link
                  to={`/tournaments/${tournament.slug}/auction`}
                  className="sg-btn-secondary w-full inline-flex items-center justify-center gap-2"
                >
                  <Gavel className="w-4 h-4 text-amber-500" />
                  <span>Open Player Auction Board</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Registration Modal (Unchanged Backend Flow) */}
      <Modal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        title="Tournament Registration"
        subtitle={tournament.title}
      >
        {registerSuccess ? (
          <div className="py-4 space-y-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <div>
              <h4 className="text-lg font-bold text-white">Successfully Registered!</h4>
              <p className="text-xs text-slate-300 max-w-sm mx-auto mt-1">
                Your entry for <strong className="text-white">{teamOrParticipantName}</strong> is
                confirmed. Show your check-in QR at the venue desk on match day.
              </p>
            </div>

            {lastRegistration?.eligibilityStatus === 'FLAGGED' && (
              <div className="flex items-start gap-2 text-left p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Category check needed:{' '}
                  {lastRegistration.eligibilityNote ||
                    'the organiser will verify your category before fixtures are published.'}
                </span>
              </div>
            )}

            {lastRegistration?.checkInToken && (
              <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                <p className="text-xs font-black uppercase tracking-wide text-slate-300 mb-3">
                  Your check-in QR pass
                </p>
                <CheckInQr token={lastRegistration.checkInToken} tournamentId={tournament.id} size={170} />
              </div>
            )}

            {lastRegistration?.paymentStatus === 'UNPAID' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handlePayEntryFee()}
                  disabled={payingFee}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  {payingFee
                    ? 'Processing payment…'
                    : `Pay entry fee ₹${tournament.entryFeeInr} securely`}
                </button>
                {payError && <p className="text-xs text-red-300">{payError}</p>}
                <p className="text-[11px] text-slate-500">
                  UPI / cards via Razorpay. Your spot is held while payment completes.
                </p>
              </div>
            )}

            {lastRegistration?.paymentStatus === 'PAID' && (
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-full px-3 py-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Entry fee paid
                {lastRegistration.razorpayPaymentId
                  ? ` · ${lastRegistration.razorpayPaymentId}`
                  : ''}
              </p>
            )}

            {lastRegistration?.id && (
              <Link
                to={`/tournaments/${tournament.slug}/certificate/${lastRegistration.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200"
              >
                <Award className="w-4 h-4" /> View your participation certificate
              </Link>
            )}

            <button
              onClick={() => setRegisterModalOpen(false)}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4 text-sm text-left">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Team or Participant Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Marina Colts U-14 or Athlete Name"
                value={teamOrParticipantName}
                onChange={(e) => setTeamOrParticipantName(e.target.value)}
                className="w-full min-h-[48px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[16px] text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Select Event Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[48px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[16px] text-white"
              >
                {tournament.categories?.map((c: string) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Contact Mobile *</label>
                <input
                  type="tel"
                  required
                  placeholder="9840112233"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[48px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[16px] text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Contact Email *</label>
                <input
                  type="email"
                  required
                  placeholder="coach@team.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[48px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[16px] text-white"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={registerLoading}
                className="w-full min-h-[52px] py-3 bg-[#047857] hover:bg-[#064E3B] text-white font-bold rounded-xl transition-all text-[15px] disabled:opacity-50"
              >
                {registerLoading
                  ? 'Confirming Entry...'
                  : `Confirm Registration (₹${tournament.entryFeeInr})`}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <TournamentPosterStudio
        isOpen={posterOpen}
        onClose={() => setPosterOpen(false)}
        tournament={tournament}
        defaultTemplate={posterTemplate}
      />
    </div>
  );
};
