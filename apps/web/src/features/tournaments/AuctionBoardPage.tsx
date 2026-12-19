import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Gavel, Wallet, Users, XCircle, CheckCircle2, PauseCircle, PlayCircle } from 'lucide-react';

const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/**
 * Player auction board (Phase 3).
 * Public board: teams/purses, squads, lots and bid history.
 * Organiser controls (owner/admin only, enforced server-side): create the
 * auction, add teams/players, sell lots against purses, pass lots, close.
 */
export const AuctionBoardPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user, isAuthenticated } = useAuth();
  const [tournament, setTournament] = useState<any | null>(null);
  const [board, setBoard] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [auctionForm, setAuctionForm] = useState({ title: 'Player Auction', pursePerTeamInr: 1000000 });
  const [teamForm, setTeamForm] = useState({ name: '', shortCode: '' });
  const [playerForm, setPlayerForm] = useState({ name: '', category: '', role: 'All-Rounder', basePriceInr: 10000 });
  const [sellForms, setSellForms] = useState<Record<string, { teamId: string; amountInr: string }>>({});

  const loadBoard = useCallback(async (tournamentId: string) => {
    const res = await api.get(`/tournaments/${tournamentId}/auction`);
    if (res.data.success) setBoard(res.data.data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/tournaments/${slug}`);
        if (!res.data.success) throw new Error('Tournament not found');
        const t = res.data.data;
        if (cancelled) return;
        setTournament(t);
        setPlayerForm((f) => ({ ...f, category: t.categories?.[0] || 'Open' }));
        await loadBoard(t.id);
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.error?.message || 'Could not load this tournament.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, loadBoard]);

  // Gentle live refresh so spectators see sales as they happen.
  useEffect(() => {
    if (!tournament?.id) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadBoard(tournament.id).catch(() => {});
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [tournament?.id, loadBoard]);

  const act = async (fn: () => Promise<any>, successMsg: string) => {
    setMsg('');
    try {
      await fn();
      setMsg(successMsg);
      if (tournament?.id) await loadBoard(tournament.id);
    } catch (err: any) {
      setMsg(err?.response?.data?.error?.message || 'Action failed. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400" />
      </div>
    );
  }
  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-20 text-center px-4">
        <h2 className="text-2xl font-bold text-white">Auction unavailable</h2>
        <p className="text-sm text-slate-400 mt-2">{error || 'Tournament not found.'}</p>
        <Link to="/tournaments" className="mt-4 inline-block text-emerald-400 underline text-xs font-bold">Back to tournaments</Link>
      </div>
    );
  }

  const isManager = Boolean(
    isAuthenticated &&
      user &&
      (user.id === tournament.organizerId || user.role === 'SUPER_ADMIN' || user.role === 'SPORTS_ADMIN')
  );
  const auction = board?.auction || null;
  const teams: any[] = board?.teams || [];
  const players: any[] = board?.players || [];
  const available = players.filter((p) => p.status === 'AVAILABLE' || p.status === 'PASSED');
  const sold = players.filter((p) => p.status === 'SOLD');

  const inputCls =
    'w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <Link to={`/tournaments/${tournament.slug}`} className="text-xs font-bold text-slate-400 hover:text-white">
            ← {tournament.title}
          </Link>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Gavel className="w-7 h-7 text-amber-400" />
            {auction ? auction.title : 'Player Auction'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {tournament.sport} · {tournament.venue}, {tournament.city}
            {auction && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-black uppercase bg-slate-800 border border-slate-700 text-slate-200">
                {auction.status}
              </span>
            )}
          </p>
          {msg && <p className="mt-3 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">{msg}</p>}
        </div>

        {/* Manager: create auction */}
        {isManager && !auction && (
          <form
            className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                () => api.post(`/tournaments/${tournament.id}/auction`, {
                  title: auctionForm.title,
                  pursePerTeamInr: Number(auctionForm.pursePerTeamInr),
                }),
                'Auction created. Add teams and players below.'
              );
            }}
          >
            <input className={inputCls} value={auctionForm.title} onChange={(e) => setAuctionForm({ ...auctionForm, title: e.target.value })} placeholder="Auction title" aria-label="Auction title" />
            <input className={inputCls} type="number" min={1000} step={1000} value={auctionForm.pursePerTeamInr} onChange={(e) => setAuctionForm({ ...auctionForm, pursePerTeamInr: Number(e.target.value) })} placeholder="Purse per team (₹)" aria-label="Purse per team in rupees" />
            <button type="submit" className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black">Create auction</button>
          </form>
        )}

        {/* Manager: add team / player */}
        {isManager && auction && auction.status !== 'CLOSED' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void act(() => api.post(`/tournaments/${tournament.id}/auction/teams`, teamForm), `Team ${teamForm.name} joined with ${inr(auction.pursePerTeamInr)} purse.`);
                setTeamForm({ name: '', shortCode: '' });
              }}
            >
              <h3 className="text-sm font-black text-white flex items-center gap-2"><Users className="w-4 h-4 text-emerald-400" /> Add bidding team</h3>
              <div className="grid grid-cols-[1fr_90px] gap-2">
                <input className={inputCls} required value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="Team name *" aria-label="Team name" />
                <input className={inputCls} value={teamForm.shortCode} onChange={(e) => setTeamForm({ ...teamForm, shortCode: e.target.value })} placeholder="Code" aria-label="Team short code" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-black">Add team ({inr(auction.pursePerTeamInr)} purse)</button>
            </form>

            <form
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void act(
                  () => api.post(`/tournaments/${tournament.id}/auction/players`, { ...playerForm, basePriceInr: Number(playerForm.basePriceInr) }),
                  `Player ${playerForm.name} added to the lots.`
                );
                setPlayerForm((f) => ({ ...f, name: '' }));
              }}
            >
              <h3 className="text-sm font-black text-white flex items-center gap-2"><Gavel className="w-4 h-4 text-amber-400" /> Add player lot</h3>
              <input className={inputCls} required value={playerForm.name} onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })} placeholder="Player / team name *" aria-label="Player name" />
              <div className="grid grid-cols-3 gap-2">
                <select className={inputCls} value={playerForm.category} onChange={(e) => setPlayerForm({ ...playerForm, category: e.target.value })} aria-label="Category">
                  {(tournament.categories?.length ? tournament.categories : ['Open']).map((c: string) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input className={inputCls} value={playerForm.role} onChange={(e) => setPlayerForm({ ...playerForm, role: e.target.value })} placeholder="Role" aria-label="Playing role" />
                <input className={inputCls} type="number" min={100} step={100} value={playerForm.basePriceInr} onChange={(e) => setPlayerForm({ ...playerForm, basePriceInr: Number(e.target.value) })} placeholder="Base ₹" aria-label="Base price in rupees" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">Add to auction lots</button>
            </form>
          </div>
        )}

        {!auction && !isManager && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
            <Gavel className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="mt-3 text-sm font-bold text-white">No auction scheduled yet</p>
            <p className="text-xs text-slate-400 mt-1">The organiser hasn't opened the auction room for this tournament. Check back closer to the event.</p>
          </div>
        )}

        {auction && (
          <>
            {/* Teams + purses */}
            <section>
              <h2 className="text-base font-black text-white flex items-center gap-2 mb-3">
                <Wallet className="w-5 h-5 text-emerald-400" /> Teams & purses
                {isManager && (
                  <select
                    className="ml-auto bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                    value={auction.status}
                    aria-label="Auction status"
                    onChange={(e) => void act(() => api.patch(`/tournaments/${tournament.id}/auction`, { status: e.target.value }), `Auction ${e.target.value.toLowerCase()}.`)}
                  >
                    <option value="OPEN">Open</option>
                    <option value="PAUSED">Paused</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                )}
              </h2>
              {teams.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-5">No teams yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {teams.map((t: any) => {
                    const pct = auction.pursePerTeamInr > 0 ? Math.round((t.purseRemainingInr / auction.pursePerTeamInr) * 100) : 0;
                    return (
                      <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-white truncate">{t.name}{t.shortCode ? <span className="ml-1.5 text-[11px] text-slate-400 font-bold">{t.shortCode}</span> : null}</span>
                          <span className="text-[11px] font-bold text-slate-400 shrink-0">{t.squad.length} players</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>Spent <strong className="text-white">{inr(t.spentInr)}</strong></span>
                          <span>Left <strong className="text-emerald-300">{inr(t.purseRemainingInr)}</strong></span>
                        </div>
                        {t.squad.length > 0 && (
                          <ul className="pt-1 space-y-1 max-h-32 overflow-y-auto">
                            {t.squad.map((p: any) => (
                              <li key={p.id} className="flex justify-between text-[11px] text-slate-300">
                                <span className="truncate">{p.name}</span>
                                <span className="font-bold text-amber-300 tabular-nums shrink-0 ml-2">{inr(p.soldPriceInr || 0)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Lots */}
            <section>
              <h2 className="text-base font-black text-white flex items-center gap-2 mb-3">
                <Gavel className="w-5 h-5 text-amber-400" /> Auction lots
                <span className="text-xs font-bold text-slate-400">({available.length} up · {sold.length} sold)</span>
              </h2>
              {players.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-900 border border-slate-800 rounded-2xl p-5">No players in the pool yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {players.map((p: any) => {
                    const sell = sellForms[p.id] || { teamId: teams[0]?.id || '', amountInr: String(p.basePriceInr) };
                    const topBid = p.bids?.[0];
                    return (
                      <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-black text-slate-500 tabular-nums">LOT {p.lotOrder}</span>
                              <span className="font-bold text-white">{p.name}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                p.status === 'SOLD' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : p.status === 'PASSED' ? 'bg-slate-500/15 text-slate-300 border border-slate-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              }`}>
                                {p.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">
                              {p.category} · {p.role} · Base <strong className="text-white">{inr(p.basePriceInr)}</strong>
                              {topBid ? <> · Top bid <strong className="text-amber-300">{inr(topBid.amountInr)}</strong></> : null}
                              {p.status === 'SOLD' && p.soldPriceInr ? <> · Sold for <strong className="text-emerald-300">{inr(p.soldPriceInr)}</strong></> : null}
                            </p>
                          </div>

                          {isManager && auction.status === 'OPEN' && p.status !== 'SOLD' && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <select
                                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white max-w-[170px]"
                                value={sell.teamId}
                                aria-label={`Buying team for ${p.name}`}
                                onChange={(e) => setSellForms((prev) => ({ ...prev, [p.id]: { ...sell, teamId: e.target.value } }))}
                              >
                                {teams.map((t: any) => (
                                  <option key={t.id} value={t.id}>{t.name} ({inr(t.purseRemainingInr)} left)</option>
                                ))}
                              </select>
                              <input
                                className="w-[110px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white tabular-nums"
                                type="number"
                                min={p.basePriceInr}
                                step={100}
                                value={sell.amountInr}
                                aria-label={`Winning bid for ${p.name} in rupees`}
                                onChange={(e) => setSellForms((prev) => ({ ...prev, [p.id]: { ...sell, amountInr: e.target.value } }))}
                              />
                              <button
                                type="button"
                                disabled={!teams.length}
                                onClick={() => void act(
                                  () => api.post(`/tournaments/${tournament.id}/auction/players/${p.id}/sell`, { teamId: sell.teamId, amountInr: Number(sell.amountInr) }),
                                  `${p.name} sold for ${inr(Number(sell.amountInr))}!`
                                )}
                                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black disabled:opacity-40 inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Sell
                              </button>
                              <button
                                type="button"
                                onClick={() => void act(() => api.post(`/tournaments/${tournament.id}/auction/players/${p.id}/pass`), `${p.name} passed — stays in the pool.`)}
                                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Pass
                              </button>
                            </div>
                          )}
                        </div>
                        {p.bids?.length > 0 && (
                          <p className="mt-2 text-[11px] text-slate-500">
                            Bids: {p.bids.map((b: any) => `${inr(b.amountInr)}`).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {(auction.status === 'PAUSED' || auction.status === 'CLOSED') && (
              <p className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                {auction.status === 'PAUSED' ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                Auction is {auction.status.toLowerCase()} — sales are paused.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
