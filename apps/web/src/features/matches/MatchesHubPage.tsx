import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Modal } from '../../components/common/Modal.js';
import {
  Radio,
  Plus,
  Users,
  Trophy,
  MapPin,
  Calendar,
  Play,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { SCORING_SPORTS, CRICKET_FORMATS } from '@sports-ghuru/shared';

export const MatchesHubPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [matches, setMatches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSport, setSelectedSport] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'matches' | 'teams'>('matches');

  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [matchForm, setMatchForm] = useState({
    title: '',
    sport: 'Cricket',
    format: 'T20',
    competitionCategory: 'Senior Club',
    venue: 'Chepauk MAC B-Ground',
    city: 'Chennai',
    scheduledAt: '2026-11-26T16:00',
    team1Name: '',
    team2Name: '',
    overs: 20,
  });

  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [teamForm, setTeamForm] = useState({
    name: '',
    shortCode: '',
    sport: 'Cricket',
    city: 'Chennai',
    captainName: '',
    playersText: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSport !== 'ALL') params.set('sport', selectedSport);
      if (selectedStatus !== 'ALL') params.set('status', selectedStatus);
      const [mRes, tRes] = await Promise.all([
        api.get(`/matches?${params.toString()}`),
        api.get(`/matches/teams${selectedSport !== 'ALL' ? `?sport=${selectedSport}` : ''}`),
      ]);
      if (mRes.data.success) setMatches(mRes.data.data || []);
      if (tRes.data.success) setTeams(tRes.data.data || []);
    } catch (err) {
      console.error('Failed to load matches/teams', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedSport, selectedStatus]);

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/matches', {
        ...matchForm,
        rulesConfig: matchForm.sport === 'Cricket' ? { overs: Number(matchForm.overs) || 20 } : {},
      });
      if (res.data.success) {
        setShowCreateMatch(false);
        navigate(`/matches/${res.data.data.id}/score`);
      }
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to create match');
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const roster = teamForm.playersText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((playerName) => ({ playerName, role: 'Player' }));
      const res = await api.post('/matches/teams', {
        name: teamForm.name,
        shortCode: teamForm.shortCode,
        sport: teamForm.sport,
        city: teamForm.city,
        captainName: teamForm.captainName,
        roster,
      });
      if (res.data.success) {
        setShowCreateTeam(false);
        setTeamForm({ name: '', shortCode: '', sport: 'Cricket', city: 'Chennai', captainName: '', playersText: '' });
        await loadData();
      }
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to create team');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-widest mb-2">
              <Radio className="w-4 h-4 text-red-500" />
              <span>MULTI-SPORT MATCH SCORING ENGINE</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Match Center, Teams & Live Scoring
            </h1>
            <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
              Create teams, schedule Cricket, Football, Badminton, Basketball, Volleyball, Tennis & Kabaddi matches, and score live ball-by-ball or event-by-event.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {isAuthenticated ? (
              <>
                <button
                  onClick={() => setShowCreateTeam(true)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700 flex items-center gap-1.5"
                >
                  <Users className="w-4 h-4 text-blue-400" /> Create Team
                </button>
                <button
                  onClick={() => setShowCreateMatch(true)}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Create & Score Match
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-black text-xs rounded-xl"
              >
                Log In to Create / Score Matches
              </Link>
            )}
          </div>
        </div>

        {/* Tabs + Sport Filters */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('matches')}
              className={`px-4 py-2 rounded-xl text-xs font-black ${activeTab === 'matches' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
            >
              Matches ({matches.length})
            </button>
            <button
              onClick={() => setActiveTab('teams')}
              className={`px-4 py-2 rounded-xl text-xs font-black ${activeTab === 'teams' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
            >
              Teams ({teams.length})
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['ALL', ...SCORING_SPORTS].map((sp) => (
              <button
                key={sp}
                onClick={() => setSelectedSport(sp)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                  selectedSport === sp
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {sp === 'ALL' ? 'All Sports' : sp}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {activeTab === 'matches' && (
          <>
            <div className="flex items-center gap-2 mb-6 overflow-x-auto">
              {['ALL', 'LIVE', 'SCHEDULED', 'PAUSED', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setSelectedStatus(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                    selectedStatus === st
                      ? 'bg-slate-100 text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2].map((i) => (
                  <div key={i} className="h-56 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-400 text-sm">
                No matches found for this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className={`bg-slate-900 border rounded-3xl p-6 flex flex-col justify-between ${
                      m.status === 'LIVE' ? 'border-red-500/50' : 'border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 text-[10px] font-black uppercase">
                            {m.sport} • {m.format}
                          </span>
                          {m.isVerified && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-400">
                              <ShieldCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            m.status === 'LIVE'
                              ? 'bg-red-600 text-white animate-pulse'
                              : m.status === 'COMPLETED'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-slate-800 text-amber-400'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <h3 className="font-black text-base text-white">{m.title}</h3>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5" /> {m.venue}, {m.city}
                      </p>

                      <div className="mt-4 space-y-2 bg-slate-950 rounded-2xl p-4 border border-slate-800">
                        <div className="flex items-center justify-between text-sm font-bold">
                          <span className="text-white">{m.team1Name}</span>
                          <span className="text-emerald-400 font-black">{m.team1ScoreDisplay}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm font-bold">
                          <span className="text-slate-300">{m.team2Name}</span>
                          <span className="text-amber-400 font-black">{m.team2ScoreDisplay}</span>
                        </div>
                        {m.resultSummary && (
                          <div className="pt-2 border-t border-slate-800 text-xs text-blue-400 font-semibold">
                            {m.resultSummary}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <Link
                        to={`/matches/${m.id}`}
                        className="py-2.5 text-center bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1"
                      >
                        Full Scorecard <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        to={`/matches/${m.id}/score`}
                        className="py-2.5 text-center bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5" /> Live Scorer
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'teams' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {teams.map((t) => (
              <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-black">{t.sport}</span>
                  <span className="text-xs font-black text-slate-400">{t.shortCode}</span>
                </div>
                <h3 className="font-black text-lg text-white">{t.name}</h3>
                {t.captainName && <p className="text-xs text-blue-400 mt-1">Captain: {t.captainName}</p>}
                <p className="text-xs text-slate-400 mt-1">{t.city} • {t.roster?.length || 0} Players</p>
                {t.roster?.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap gap-1.5">
                    {t.roster.slice(0, 6).map((r: any, idx: number) => (
                      <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-800">
                        {r.playerName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create Match Modal */}
      <Modal isOpen={showCreateMatch} onClose={() => setShowCreateMatch(false)} title="Create & Schedule Match">
        <form onSubmit={handleCreateMatch} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Match Title *</label>
            <input
              type="text"
              required
              value={matchForm.title}
              onChange={(e) => setMatchForm({ ...matchForm, title: e.target.value })}
              placeholder="e.g. Chennai Club T20 Quarterfinal"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Sport *</label>
              <select
                value={matchForm.sport}
                onChange={(e) => setMatchForm({ ...matchForm, sport: e.target.value, format: e.target.value === 'Cricket' ? 'T20' : 'Standard' })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                {SCORING_SPORTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Format</label>
              {matchForm.sport === 'Cricket' ? (
                <select
                  value={matchForm.format}
                  onChange={(e) => {
                    const fmt = e.target.value as keyof typeof CRICKET_FORMATS;
                    setMatchForm({ ...matchForm, format: fmt, overs: CRICKET_FORMATS[fmt]?.overs || 20 });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  {Object.entries(CRICKET_FORMATS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={matchForm.format}
                  onChange={(e) => setMatchForm({ ...matchForm, format: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              )}
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 1 / Player 1 *</label>
              <input
                type="text"
                required
                value={matchForm.team1Name}
                onChange={(e) => setMatchForm({ ...matchForm, team1Name: e.target.value })}
                placeholder="Anna Nagar Strikers"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 2 / Player 2 *</label>
              <input
                type="text"
                required
                value={matchForm.team2Name}
                onChange={(e) => setMatchForm({ ...matchForm, team2Name: e.target.value })}
                placeholder="Velachery Kings"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Venue *</label>
              <input
                type="text"
                required
                value={matchForm.venue}
                onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Scheduled Date/Time *</label>
              <input
                type="datetime-local"
                required
                value={matchForm.scheduledAt}
                onChange={(e) => setMatchForm({ ...matchForm, scheduledAt: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl"
          >
            Create Match & Open Scorer
          </button>
        </form>
      </Modal>

      {/* Create Team Modal */}
      <Modal isOpen={showCreateTeam} onClose={() => setShowCreateTeam(false)} title="Create Sports Team">
        <form onSubmit={handleCreateTeam} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block font-bold text-slate-300 mb-1">Team Name *</label>
              <input
                type="text"
                required
                value={teamForm.name}
                onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Short Code *</label>
              <input
                type="text"
                required
                maxLength={6}
                value={teamForm.shortCode}
                onChange={(e) => setTeamForm({ ...teamForm, shortCode: e.target.value })}
                placeholder="ANSS"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white uppercase"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Sport *</label>
              <select
                value={teamForm.sport}
                onChange={(e) => setTeamForm({ ...teamForm, sport: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                {SCORING_SPORTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-bold text-slate-300 mb-1">Captain Name</label>
              <input
                type="text"
                value={teamForm.captainName}
                onChange={(e) => setTeamForm({ ...teamForm, captainName: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-bold text-slate-300 mb-1">Players (one name per line)</label>
              <textarea
                rows={4}
                value={teamForm.playersText}
                onChange={(e) => setTeamForm({ ...teamForm, playersText: e.target.value })}
                placeholder="S. Kavin Kumar&#10;R. Vignesh&#10;M. Karthik"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl">
            Save Team
          </button>
        </form>
      </Modal>
    </div>
  );
};
