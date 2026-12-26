import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  computePlayerOfSeries,
  computeSeriesState,
  computeSeriesStats,
  formatDateDMY,
  type SeriesConfig,
  type SeriesMatchInput,
} from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { Award, ChevronLeft, Plus, Printer, Trash2, Trophy } from 'lucide-react';

const STORAGE_KEY = 'sg_series_planner_v1';

function loadSeriesList(): SeriesConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSeriesList(list: SeriesConfig[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

export const SeriesPlannerPage: React.FC = () => {
  const [seriesList, setSeriesList] = useState<SeriesConfig[]>(() => loadSeriesList());
  const [selectedId, setSelectedId] = useState<string | null>(() => loadSeriesList()[0]?.id || null);
  const [existingMatches, setExistingMatches] = useState<any[]>([]);

  // Create series form
  const [name, setName] = useState('');
  const [team1Name, setTeam1Name] = useState('CSK');
  const [team2Name, setTeam2Name] = useState('RCB');
  const [format, setFormat] = useState('T20');
  const [totalMatches, setTotalMatches] = useState(5);
  const [venue, setVenue] = useState('Chepauk, Chennai');
  const [showCreate, setShowCreate] = useState(() => loadSeriesList().length === 0);

  // Add/link match form
  const [linkMatchId, setLinkMatchId] = useState('');

  useEffect(() => {
    saveSeriesList(seriesList);
  }, [seriesList]);

  useEffect(() => {
    api
      .get('/matches?limit=50')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setExistingMatches(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === selectedId) || seriesList[0] || null,
    [seriesList, selectedId]
  );

  const seriesState = useMemo(
    () => (activeSeries ? computeSeriesState(activeSeries) : null),
    [activeSeries]
  );
  const seriesStats = useMemo(
    () => (activeSeries ? computeSeriesStats(activeSeries.matches) : null),
    [activeSeries]
  );
  const playerOfSeries = useMemo(
    () => (activeSeries ? computePlayerOfSeries(activeSeries.matches) : null),
    [activeSeries]
  );

  const handleCreateSeries = (e: React.FormEvent) => {
    e.preventDefault();
    const t1 = team1Name.trim();
    const t2 = team2Name.trim();
    if (!t1 || !t2 || t1.toLowerCase() === t2.toLowerCase()) return;
    const total = Math.max(1, Math.min(11, Number(totalMatches) || 3));
    const created: SeriesConfig = {
      id: `ser-${Date.now()}`,
      name: name.trim() || `${t1} vs ${t2} ${total}-Match ${format} Series`,
      sport: 'Cricket',
      format,
      team1Name: t1,
      team2Name: t2,
      totalMatches: total,
      venue: venue.trim(),
      createdAt: new Date().toISOString(),
      matches: Array.from({ length: total }).map((_, idx) => ({
        id: `m-${Date.now()}-${idx + 1}`,
        matchNumber: idx + 1,
        title: `Match ${idx + 1}: ${t1} vs ${t2}`,
        status: 'SCHEDULED',
        team1Name: t1,
        team2Name: t2,
        venue: venue.trim(),
      })),
    };
    setSeriesList((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setShowCreate(false);
    setName('');
  };

  const updateSeriesMatch = (matchId: string, patch: Partial<SeriesMatchInput>) => {
    if (!activeSeries) return;
    setSeriesList((prev) =>
      prev.map((s) =>
        s.id !== activeSeries.id
          ? s
          : {
              ...s,
              matches: s.matches.map((m) => (m.id === matchId ? { ...m, ...patch } : m)),
            }
      )
    );
  };

  const linkRealMatch = (slotMatchId: string, realId: string) => {
    const found = existingMatches.find((m) => m.id === realId);
    if (!found) return;
    updateSeriesMatch(slotMatchId, {
      title: found.title,
      status: found.status,
      winnerName: found.winnerName || null,
      resultSummary: found.resultSummary || null,
      team1ScoreDisplay: found.team1ScoreDisplay,
      team2ScoreDisplay: found.team2ScoreDisplay,
      scheduledAt: found.scheduledAt,
      venue: found.venue,
    });
    setLinkMatchId('');
  };

  const deleteSeries = (id: string) => {
    setSeriesList((prev) => prev.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <Link to="/matches" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
              <ChevronLeft className="w-4 h-4" /> Back to Matches
            </Link>
            <h1 className="text-xl sm:text-2xl font-black text-white">Series Planner (3 / 5 Match)</h1>
            <p className="text-xs text-slate-400">
              Track bilateral Cricket series standings, dead rubbers, aggregate stats, and Player of the Series.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> New Series
          </button>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 font-semibold">
          Note: Series plans are currently saved in this browser (local preview storage) while database migration sync is pending.
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreateSeries}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
          >
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-300 mb-1">Series Name (optional)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chennai Summer Trophy"
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 1 *</label>
              <input
                type="text"
                required
                value={team1Name}
                onChange={(e) => setTeam1Name(e.target.value)}
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 2 *</label>
              <input
                type="text"
                required
                value={team2Name}
                onChange={(e) => setTeam2Name(e.target.value)}
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Matches in Series</label>
              <select
                value={totalMatches}
                onChange={(e) => setTotalMatches(Number(e.target.value))}
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
              >
                <option value={3}>3-match series (first to 2)</option>
                <option value={5}>5-match series (first to 3)</option>
                <option value={7}>7-match series (first to 4)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
              >
                {['T10', 'T20', 'ODI', 'CUSTOM'].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-300 mb-1">Venue / City</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[40px] px-4 rounded-xl bg-slate-800 text-slate-200 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-xl bg-emerald-500 text-slate-950 font-black"
              >
                Create Series
              </button>
            </div>
          </form>
        )}

        {seriesList.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {seriesList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  activeSeries?.id === s.id
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-slate-900 text-slate-200 border-slate-800'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}

        {activeSeries && seriesState && (
          <div className="space-y-4">
            {/* Series Standing Hero */}
            <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/35 p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                    {activeSeries.totalMatches}-match {activeSeries.format} series
                  </div>
                  <h2 className="text-lg sm:text-2xl font-black text-white mt-0.5">{activeSeries.name}</h2>
                  <p className="text-sm font-bold text-amber-300 mt-1 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 shrink-0" /> {seriesState.headline}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print poster
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSeries(activeSeries.id)}
                    className="min-h-[38px] px-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1"
                    aria-label="Delete series"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center pt-2">
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-xs text-slate-300 truncate">{activeSeries.team1Name}</div>
                  <div className="text-2xl font-black text-emerald-300 tabular-nums">{seriesState.team1Wins}</div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-xs text-slate-300">Ties / NR</div>
                  <div className="text-2xl font-black text-slate-200 tabular-nums">
                    {seriesState.ties}/{seriesState.noResults}
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-xs text-slate-300 truncate">{activeSeries.team2Name}</div>
                  <div className="text-2xl font-black text-amber-300 tabular-nums">{seriesState.team2Wins}</div>
                </div>
              </div>
            </div>

            {/* Player of the Series */}
            {playerOfSeries && (
              <div className="bg-slate-900 border border-amber-500/35 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-300">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase text-amber-300">Player of the Series (MVP)</div>
                    <div className="text-base font-black text-white">
                      {playerOfSeries.playerName}
                      {playerOfSeries.teamName ? ` · ${playerOfSeries.teamName}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black text-emerald-300 tabular-nums">{playerOfSeries.mvpPoints}</div>
                  <div className="text-[11px] text-slate-400">MVP pts</div>
                </div>
              </div>
            )}

            {/* Match Slots */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-black text-white text-sm">Series Matches</h3>
              <div className="space-y-2.5 text-xs">
                {activeSeries.matches.map((m, idx) => {
                  const lbl = seriesState.matchLabels.find((x) => x.matchId === m.id);
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-white">
                            {lbl?.label || `Match ${idx + 1}`}
                          </span>
                          {lbl?.isDeadRubber && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px] font-bold">
                              Dead rubber
                            </span>
                          )}
                          <div className="text-slate-400 mt-0.5">
                            {m.venue || activeSeries.venue}
                            {m.scheduledAt ? ` · ${formatDateDMY(m.scheduledAt)}` : ''}
                          </div>
                        </div>
                        <div className="font-bold text-emerald-300">
                          {m.winnerName
                            ? `${m.winnerName} won`
                            : m.status === 'NO_RESULT'
                              ? 'No result'
                              : m.status === 'COMPLETED'
                                ? 'Tied'
                                : 'Upcoming'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Result for Match ${idx + 1}`}
                          value={
                            m.winnerName || (m.status === 'NO_RESULT' ? '__NR__' : m.status === 'COMPLETED' ? '__TIE__' : '')
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              updateSeriesMatch(m.id, { status: 'SCHEDULED', winnerName: null });
                            } else if (val === '__NR__') {
                              updateSeriesMatch(m.id, { status: 'NO_RESULT', winnerName: null });
                            } else if (val === '__TIE__') {
                              updateSeriesMatch(m.id, { status: 'COMPLETED', winnerName: null, resultSummary: 'Match Tied' });
                            } else {
                              updateSeriesMatch(m.id, { status: 'COMPLETED', winnerName: val, resultSummary: `${val} won` });
                            }
                          }}
                          className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 text-white font-bold"
                        >
                          <option value="">Set result…</option>
                          <option value={activeSeries.team1Name}>{activeSeries.team1Name} won</option>
                          <option value={activeSeries.team2Name}>{activeSeries.team2Name} won</option>
                          <option value="__TIE__">Tied</option>
                          <option value="__NR__">No result / Abandoned</option>
                        </select>

                        {existingMatches.length > 0 && (
                          <select
                            aria-label={`Link existing match for Match ${idx + 1}`}
                            value={linkMatchId}
                            onChange={(e) => {
                              if (e.target.value) linkRealMatch(m.id, e.target.value);
                            }}
                            className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 text-slate-200"
                          >
                            <option value="">Link existing match…</option>
                            {existingMatches.slice(0, 20).map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.title}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Aggregate Stats Leaders */}
            {seriesStats && seriesStats.playerRows.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                  <div className="text-slate-400">Most runs</div>
                  <div className="font-black text-white truncate mt-0.5">{seriesStats.mostRuns?.playerName || '—'}</div>
                  <div className="text-emerald-300 font-bold">{seriesStats.mostRuns?.runs || 0} runs</div>
                </div>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                  <div className="text-slate-400">Best score</div>
                  <div className="font-black text-white truncate mt-0.5">{seriesStats.bestScore?.playerName || '—'}</div>
                  <div className="text-emerald-300 font-bold">{seriesStats.bestScore?.highestScore || 0}</div>
                </div>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                  <div className="text-slate-400">Most wickets</div>
                  <div className="font-black text-white truncate mt-0.5">{seriesStats.mostWickets?.playerName || '—'}</div>
                  <div className="text-amber-300 font-bold">{seriesStats.mostWickets?.wickets || 0} wkts</div>
                </div>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                  <div className="text-slate-400">Best bowling</div>
                  <div className="font-black text-white truncate mt-0.5">{seriesStats.bestBowlingFigures?.playerName || '—'}</div>
                  <div className="text-amber-300 font-bold">
                    {seriesStats.bestBowlingFigures
                      ? `${seriesStats.bestBowlingFigures.bestWickets}/${seriesStats.bestBowlingFigures.bestRunsConceded}`
                      : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
