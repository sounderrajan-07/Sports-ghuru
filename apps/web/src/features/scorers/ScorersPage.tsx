import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { Star, MapPin, CalendarPlus, ClipboardList, BadgeCheck, MessageSquare } from 'lucide-react';

const inputCls = 'w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white';

/**
 * Scorer marketplace (Phase 3): discover scorers/officials by sport & city,
 * request bookings, manage your own listing + bookings, and rate completed
 * scorers. Server enforces ownership on every mutation.
 */
export const ScorersPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sport, setSport] = useState('ALL');
  const [city, setCity] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [msg, setMsg] = useState('');

  const [myListings, setMyListings] = useState<any[]>([]);
  const [assignedFixtures, setAssignedFixtures] = useState<any[]>([]);
  const [myBookings, setMyBookings] = useState<{ asScorer: any[]; asRequester: any[] }>({ asScorer: [], asRequester: [] });
  const [myEarnings, setMyEarnings] = useState<{
    totalEarnedInr: number;
    pendingPayoutInr: number;
    completedBookingsCount: number;
    matchesScoredCount: number;
  } | null>(null);
  const [listingForm, setListingForm] = useState({ sport: 'Cricket', city: 'Chennai', rateInrPerMatch: 500, experienceYears: 1, bio: '', isAvailable: true });
  const [bookingForms, setBookingForms] = useState<Record<string, { eventDate: string; venue: string; requesterPhone: string; notes: string }>>({});
  const [ratingForms, setRatingForms] = useState<Record<string, { stars: string; comment: string }>>({});
  const [openReviewsFor, setOpenReviewsFor] = useState<Record<string, any[] | null>>({});

  const loadListings = useCallback(async () => {
    const params = new URLSearchParams();
    if (sport !== 'ALL') params.set('sport', sport);
    if (city.trim()) params.set('city', city.trim());
    if (availableOnly) params.set('availableOnly', 'true');
    const res = await api.get(`/scorers/listings?${params.toString()}`);
    if (res.data.success) setListings(res.data.data || []);
  }, [sport, city, availableOnly]);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated) return;
    const [mineRes, bookingsRes, assignedRes, earningsRes] = await Promise.all([
      api.get('/scorers/my-listings').catch(() => null),
      api.get('/scorers/my-bookings').catch(() => null),
      api.get('/tournament-os/my/assigned-matches').catch(() => null),
      api.get('/scorers/my-earnings').catch(() => null),
    ]);
    if (mineRes?.data?.success) setMyListings(mineRes.data.data || []);
    if (assignedRes?.data?.success) setAssignedFixtures(assignedRes.data.data || []);
    if (earningsRes?.data?.success) setMyEarnings(earningsRes.data.data || null);
    if (bookingsRes?.data?.success) {
      setMyBookings({
        asScorer: bookingsRes.data.data?.asScorer || [],
        asRequester: bookingsRes.data.data?.asRequester || [],
      });
    }
  }, [isAuthenticated]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        await loadListings();
      } finally {
        setLoading(false);
      }
    })();
  }, [loadListings]);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const act = async (fn: () => Promise<any>, successMsg: string) => {
    setMsg('');
    try {
      await fn();
      setMsg(successMsg);
      await Promise.all([loadListings(), loadMine()]);
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Action failed. Please try again.');
    }
  };

  const stars = (avg: number) => (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${avg} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= Math.round(avg) ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`} />
      ))}
    </span>
  );

  const bookingRow = (b: any, role: 'scorer' | 'requester') => (
    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-bold text-white truncate">
          {role === 'scorer' ? b.requesterName : b.listing?.scorerName} · {b.eventDate}
          {b.venue ? ` · ${b.venue}` : ''}
        </div>
        <div className="text-[11px] text-slate-400 truncate">
          {b.notes || 'No notes'} {b.requesterPhone ? `· ${b.requesterPhone}` : ''}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[11px] font-bold">{b.status}</span>
        {role === 'scorer' && b.status === 'REQUESTED' && (
          <>
            <button type="button" className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black" onClick={() => void act(() => api.patch(`/scorers/bookings/${b.id}/status`, { status: 'CONFIRMED' }), 'Booking confirmed.')}>Confirm</button>
            <button type="button" className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-black" onClick={() => void act(() => api.patch(`/scorers/bookings/${b.id}/status`, { status: 'DECLINED' }), 'Booking declined.')}>Decline</button>
          </>
        )}
        {role === 'scorer' && b.status === 'CONFIRMED' && (
          <button type="button" className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black" onClick={() => void act(() => api.patch(`/scorers/bookings/${b.id}/status`, { status: 'COMPLETED' }), 'Marked completed — requester can now rate you from their bookings.')}>Complete</button>
        )}
        {(b.status === 'REQUESTED' || b.status === 'CONFIRMED') && (
          <button type="button" className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold" onClick={() => void act(() => api.patch(`/scorers/bookings/${b.id}/status`, { status: 'CANCELLED' }), 'Booking cancelled.')}>Cancel</button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4" /> Scorer Marketplace
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white">Hire a verified scorer</h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Independent scorers with ratings from real matches. Book for your fixture — confirmed scorers make matches
            Official-Scored from ball one, which feeds athletes' Verified Stats trust levels.
          </p>
          {msg && <p className="mt-3 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">{msg}</p>}
        </div>

        {/* Assigned Tournament Scoring Desk (Scope-Protected) */}
        {isAuthenticated && assignedFixtures.length > 0 && (
          <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <BadgeCheck className="w-4 h-4" /> My Assigned Tournament Matches ({assignedFixtures.length})
              </h2>
              <span className="text-[11px] text-slate-400">Only matches assigned to you appear here</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {assignedFixtures.map((fx: any) => (
                <div key={fx.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-amber-300 truncate">
                      {fx.tournament?.title || 'Tournament'} • {fx.roundName} M#{fx.matchNumber}
                    </div>
                    <div className="text-xs font-black text-white truncate">
                      {fx.team1Name} vs {fx.team2Name}
                    </div>
                    <div className="text-[11px] text-slate-400">{fx.status}</div>
                  </div>
                  {fx.scoringMatchId ? (
                    <Link
                      to={`/matches/${fx.scoringMatchId}/score`}
                      className="shrink-0 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                    >
                      Open Scoreboard →
                    </Link>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">Awaiting Launch</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label htmlFor="scorer-sport" className="block text-xs font-bold text-slate-400 mb-1">Sport</label>
            <select id="scorer-sport" value={sport} onChange={(e) => setSport(e.target.value)} className="min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-semibold">
              <option value="ALL">All sports</option>
              {SCORING_SPORTS.map((sp) => (
                <option key={sp} value={sp}>{sp}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="scorer-city" className="block text-xs font-bold text-slate-400 mb-1">City / area</label>
            <input id="scorer-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Chennai…" className="min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-semibold w-44" />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 pb-2.5 cursor-pointer">
            <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="w-4 h-4 accent-emerald-500" />
            Available only
          </label>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
            <ClipboardList className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="mt-3 text-sm font-bold text-white">No scorers listed yet</p>
            <p className="text-xs text-slate-400 mt-1">Be the first — create your scorer listing below (sign in required).</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {listings.map((l: any) => {
              const isOwn = isAuthenticated && user?.id === l.userId;
              const bf = bookingForms[l.id] || { eventDate: '', venue: '', requesterPhone: '', notes: '' };
              const rf = ratingForms[l.id] || { stars: '5', comment: '' };
              const reviews = openReviewsFor[l.id];
              return (
                <div key={l.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-black text-white truncate">{l.scorerName}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" /> {l.city} · {l.sport} · {l.experienceYears} yrs exp
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${l.isAvailable ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-slate-500/15 text-slate-300 border border-slate-500/30'}`}>
                      {l.isAvailable ? 'Available' : 'Busy'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    {stars(l.ratingAvg || 0)}
                    <span className="font-bold text-white tabular-nums">{(l.ratingAvg || 0).toFixed(1)}</span>
                    <span className="text-slate-500">({l.ratingCount || 0} ratings)</span>
                    <button
                      type="button"
                      className="ml-auto text-[11px] font-bold text-emerald-400 hover:underline inline-flex items-center gap-1"
                      onClick={async () => {
                        if (reviews) {
                          setOpenReviewsFor((prev) => ({ ...prev, [l.id]: null }));
                          return;
                        }
                        const res = await api.get(`/scorers/listings/${l.id}/ratings`).catch(() => null);
                        setOpenReviewsFor((prev) => ({ ...prev, [l.id]: res?.data?.success ? res.data.data : [] }));
                      }}
                    >
                      <MessageSquare className="w-3 h-3" /> {reviews ? 'Hide reviews' : 'Reviews'}
                    </button>
                  </div>

                  <div className="text-lg font-black text-white tabular-nums">
                    ₹{Number(l.rateInrPerMatch || 0).toLocaleString('en-IN')}
                    <span className="text-xs font-bold text-slate-400"> / match</span>
                  </div>
                  {l.bio && <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{l.bio}</p>}

                  {Array.isArray(reviews) && (
                    <div className="space-y-1.5 bg-slate-950 border border-slate-800 rounded-xl p-2.5 max-h-36 overflow-y-auto">
                      {reviews.length === 0 && <p className="text-[11px] text-slate-500">No written reviews yet.</p>}
                      {reviews.map((r: any) => (
                        <div key={r.id} className="text-[11px]">
                          <span className="font-bold text-amber-300">{'★'.repeat(r.stars)}</span>{' '}
                          <span className="text-slate-300 font-semibold">{r.raterName || 'Anonymous'}</span>
                          {r.comment && <span className="block text-slate-400">“{r.comment}”</span>}
                        </div>
                      ))}
                    </div>
                  )}

                  {isAuthenticated && !isOwn && l.isAvailable && (
                    <form
                      className="mt-auto space-y-2 border-t border-slate-800 pt-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(
                          () => api.post(`/scorers/listings/${l.id}/bookings`, bf),
                          `Booking requested from ${l.scorerName}. They will confirm shortly.`
                        );
                      }}
                    >
                      <div className="text-[11px] font-black uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
                        <CalendarPlus className="w-3.5 h-3.5 text-emerald-400" /> Request this scorer
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="date" required className={inputCls} value={bf.eventDate} onChange={(e) => setBookingForms((p) => ({ ...p, [l.id]: { ...bf, eventDate: e.target.value } }))} aria-label="Event date" />
                        <input className={inputCls} value={bf.venue} onChange={(e) => setBookingForms((p) => ({ ...p, [l.id]: { ...bf, venue: e.target.value } }))} placeholder="Venue" aria-label="Venue" />
                      </div>
                      <input className={inputCls} value={bf.requesterPhone} onChange={(e) => setBookingForms((p) => ({ ...p, [l.id]: { ...bf, requesterPhone: e.target.value } }))} placeholder="Your phone (optional)" aria-label="Your phone" />
                      <input className={inputCls} value={bf.notes} onChange={(e) => setBookingForms((p) => ({ ...p, [l.id]: { ...bf, notes: e.target.value } }))} placeholder="Notes (format, start time…)" aria-label="Booking notes" />
                      <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black">Request booking</button>
                    </form>
                  )}

                  {isAuthenticated && !isOwn && (
                    <form
                      className="space-y-2 border-t border-slate-800 pt-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(
                          () => api.post(`/scorers/listings/${l.id}/ratings`, { stars: Number(rf.stars), comment: rf.comment || undefined }),
                          `Thanks — rated ${l.scorerName} ${rf.stars} stars.`
                        );
                      }}
                    >
                      <div className="flex gap-2">
                        <select className={`${inputCls} !w-24 tabular-nums`} value={rf.stars} onChange={(e) => setRatingForms((p) => ({ ...p, [l.id]: { ...rf, stars: e.target.value } }))} aria-label="Stars">
                          {[5, 4, 3, 2, 1].map((s) => (
                            <option key={s} value={s}>{s} ★</option>
                          ))}
                        </select>
                        <input className={inputCls} value={rf.comment} onChange={(e) => setRatingForms((p) => ({ ...p, [l.id]: { ...rf, comment: e.target.value } }))} placeholder="Short review (optional)" aria-label="Review comment" />
                      </div>
                      <button type="submit" className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[11px] font-bold inline-flex items-center justify-center gap-1.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> Rate scorer
                      </button>
                    </form>
                  )}
                  {isOwn && (
                    <p className="mt-auto text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <BadgeCheck className="w-3.5 h-3.5" /> This is your listing — manage it below.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* My scorer business */}
        {isAuthenticated && (
          <section className="space-y-4">
            <h2 className="text-lg font-black text-white">My scorer business</h2>

            <form
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void act(() => api.post('/scorers/listings', listingForm), 'Your scorer listing is live.');
              }}
            >
              <div className="text-sm font-black text-white">Create / update my listing</div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select className={inputCls} value={listingForm.sport} onChange={(e) => setListingForm({ ...listingForm, sport: e.target.value })} aria-label="Your sport">
                  {SCORING_SPORTS.map((sp) => (
                    <option key={sp} value={sp}>{sp}</option>
                  ))}
                </select>
                <input className={inputCls} value={listingForm.city} onChange={(e) => setListingForm({ ...listingForm, city: e.target.value })} placeholder="City (e.g. Chennai)" aria-label="City" />
                <input className={inputCls} type="number" min={0} step={50} value={listingForm.rateInrPerMatch} onChange={(e) => setListingForm({ ...listingForm, rateInrPerMatch: Number(e.target.value) })} placeholder="Rate ₹/match" aria-label="Rate per match in rupees" />
                <input className={inputCls} type="number" min={0} max={60} value={listingForm.experienceYears} onChange={(e) => setListingForm({ ...listingForm, experienceYears: Number(e.target.value) })} placeholder="Years exp." aria-label="Years of experience" />
              </div>
              <input className={inputCls} value={listingForm.bio} onChange={(e) => setListingForm({ ...listingForm, bio: e.target.value })} placeholder="Bio — certifications, formats you cover, areas…" aria-label="Bio" />
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={listingForm.isAvailable} onChange={(e) => setListingForm({ ...listingForm, isAvailable: e.target.checked })} className="w-4 h-4 accent-emerald-500" />
                  Available for bookings
                </label>
                <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black">Save listing</button>
                {myListings.map((l: any) => (
                  <button
                    key={l.id}
                    type="button"
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[11px] font-bold"
                    onClick={() => void act(() => api.patch(`/scorers/listings/${l.id}`, { isAvailable: !l.isAvailable }), `Listing ${!l.isAvailable ? 'now available' : 'paused'}.`)}
                  >
                    {l.sport}: {l.isAvailable ? 'Pause' : 'Go available'}
                  </button>
                ))}
              </div>
            </form>

            {myEarnings && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-slate-400">Earned (Paid)</p>
                  <p className="text-xl font-black text-emerald-400 mt-1">₹{myEarnings.totalEarnedInr}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-slate-400">Pending Payout</p>
                  <p className="text-xl font-black text-amber-300 mt-1">₹{myEarnings.pendingPayoutInr}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-slate-400">Completed Bookings</p>
                  <p className="text-xl font-black text-white mt-1">{myEarnings.completedBookingsCount}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-slate-400">Matches Scored</p>
                  <p className="text-xl font-black text-cyan-300 mt-1">{myEarnings.matchesScoredCount}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-black text-white">Bookings for my scoring</h3>
                {myBookings.asScorer.length === 0 ? (
                  <p className="text-xs text-slate-500">No booking requests yet — share your listing with organisers.</p>
                ) : (
                  myBookings.asScorer.map((b) => bookingRow(b, 'scorer'))
                )}
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-black text-white">My requests to scorers</h3>
                {myBookings.asRequester.length === 0 ? (
                  <p className="text-xs text-slate-500">No requests yet. Book a scorer from the listings above and rate them after the match.</p>
                ) : (
                  myBookings.asRequester.map((b) => bookingRow(b, 'requester'))
                )}
              </div>
            </div>
          </section>
        )}

        {!isAuthenticated && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center">
            <p className="text-sm font-bold text-white">Are you a scorer?</p>
            <p className="text-xs text-slate-400 mt-1">Sign in to list yourself, get booked for matches, and collect ratings.</p>
            <Link to="/login" className="mt-3 inline-block px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black">Sign in to list yourself</Link>
          </div>
        )}
      </div>
    </div>
  );
};
