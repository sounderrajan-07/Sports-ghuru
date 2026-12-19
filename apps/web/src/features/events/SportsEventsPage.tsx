import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import {
  Calendar,
  MapPin,
  Trophy,
  Users,
  Award,
  ChevronRight,
  Filter,
  CheckCircle,
  Clock,
  Sparkles,
  Search,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal.js';

const EVENT_TYPES = [
  { id: 'ALL', label: 'All Events' },
  { id: 'MARATHON', label: '🏃 Marathons & Runs' },
  { id: 'TOURNAMENT', label: '🏆 Tournaments' },
  { id: 'SELECTION_TRIALS', label: '🎯 Open Selection Trials' },
  { id: 'LEAGUE', label: '⚔️ Leagues' },
  { id: 'CAMP', label: '🏕️ Special Training Camps' },
];

const SPORT_OPTIONS = [
  { id: 'ALL', label: 'All Sports' },
  { id: 'GIRLS_SPORTS', label: '👧 Girls Only Trials & Meets' },
  { id: 'Silambam', label: '🎋 Silambam (சிலம்பம்)' },
  { id: 'Boxing', label: '🥊 Boxing' },
  { id: 'Hockey', label: '🏒 Hockey' },
  { id: 'Cricket', label: '🏏 Cricket' },
  { id: 'Football', label: '⚽ Football' },
  { id: 'Athletics', label: '🏃 Athletics' },
  { id: 'Badminton', label: '🏸 Badminton' },
  { id: 'Basketball', label: '🏀 Basketball' },
  { id: 'Kabaddi', label: '🤼 Kabaddi' },
  { id: 'Chess', label: '♟️ Chess' },
];

export const SportsEventsPage: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedSport, setSelectedSport] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');

  // Registration Modal State
  const [activeEvent, setActiveEvent] = useState<any>(null);
  const [showRegisterModal, setShowRegisterModal] = useState<boolean>(false);
  const [regForm, setRegForm] = useState({
    participantName: '',
    phone: '',
    email: '',
    age: '',
    category: '',
  });
  const [regSuccess, setRegSuccess] = useState<boolean>(false);
  const [regSubmitting, setRegSubmitting] = useState<boolean>(false);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedType !== 'ALL') params.append('eventType', selectedType);
      if (selectedSport !== 'ALL') params.append('sport', selectedSport);

      const res = await api.get(`/events?${params.toString()}`);
      if (res.data.success) {
        setEvents(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load sports events', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [selectedType, selectedSport]);

  const handleOpenRegister = (event: any) => {
    setActiveEvent(event);
    setRegForm({
      participantName: '',
      phone: '',
      email: '',
      age: '',
      category: event.ageCategory || 'Open',
    });
    setRegSuccess(false);
    setShowRegisterModal(true);
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegSubmitting(true);
    // Simulate direct instant registration confirmation
    setTimeout(() => {
      setRegSubmitting(false);
      setRegSuccess(true);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* 1. Header Banner */}
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-blue-400 text-xs font-black uppercase tracking-widest mb-2">
                <Trophy className="w-4 h-4 text-emerald-400" />
                <span>SPORTS GHURU COMPETITIONS & EVENTS</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                Sports Competitions, Marathons & Trials
              </h1>
              <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
                Official calendar of state-level championships, Chennai marathons, selection trials, prize-money tournaments, and youth grassroots leagues.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/tournaments"
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors"
              >
                View Tournament Brackets
              </Link>
            </div>
          </div>

          {/* Search + Event Type Filter Pills */}
          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events, venues, or cities..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
              {EVENT_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedType(t.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    selectedType === t.id
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sport Selector Pills */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider shrink-0">
              Sport:
            </span>
            {SPORT_OPTIONS.map((sport) => (
              <button
                key={sport.id}
                onClick={() => setSelectedSport(sport.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedSport === sport.id
                    ? sport.id === 'GIRLS_SPORTS'
                      ? 'bg-pink-600 text-white font-bold'
                      : 'bg-blue-600 text-white font-bold'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                {sport.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Events Cards Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-96 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            ))}
          </div>
        ) : (() => {
          const q = search.trim().toLowerCase();
          const filteredEvents = q
            ? events.filter((ev) =>
                [ev.title, ev.sport, ev.venue, ev.city, ev.description]
                  .filter(Boolean)
                  .some((v) => String(v).toLowerCase().includes(q))
              )
            : events;
          if (filteredEvents.length === 0) {
            return (
          <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-slate-800">
            <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-300">No events found for this filter</h3>
            <p className="text-xs text-slate-500 mt-1">Try switching event types, clearing search, or selecting another sport.</p>
            <button
              onClick={() => {
                setSelectedType('ALL');
                setSelectedSport('ALL');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs"
            >
              Reset Filters
            </button>
          </div>
            );
          }
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((event) => {
              const endRef = new Date(event.endDate || event.startDate);
              const isPastEvent = !Number.isNaN(endRef.getTime()) && endRef.getTime() < todayStart.getTime();
              return (
              <div
                key={event.id}
                className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-2xl hover:shadow-blue-500/5"
              >
                <div>
                  {/* Banner Image */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-800">
                    <img
                      src={event.imageUrl || event.bannerUrl || `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="100%" height="100%" fill="#0f172a"/><text x="50%" y="50%" fill="#34d399" font-family="sans-serif" font-size="28" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${event.sport || 'SPORTS GHURU'}</text></svg>`)}`}
                      alt={event.title}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = '1';
                        img.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="100%" height="100%" fill="#0f172a"/><text x="50%" y="50%" fill="#34d399" font-family="sans-serif" font-size="28" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${event.sport || 'SPORTS GHURU'}</text></svg>`)}`;
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" decoding="async" />
                    <div className="absolute inset-0 sg-hero-scrim" aria-hidden="true" />

                    {/* Floating Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="bg-slate-900/90 backdrop-blur-md text-emerald-400 font-bold text-xs px-2.5 py-1 rounded-md uppercase tracking-wider">
                        {event.sport}
                      </span>
                      <span className="bg-blue-600/90 backdrop-blur-md text-white font-bold text-xs px-2.5 py-1 rounded-md uppercase tracking-wider">
                        {event.eventType?.replace('_', ' ')}
                      </span>
                      {(event.title?.toLowerCase().includes('girl') ||
                        event.eligibility?.toLowerCase().includes('girl') ||
                        event.title?.toLowerCase().includes('women') ||
                        event.eligibility?.toLowerCase().includes('women')) && (
                        <span className="bg-pink-600/95 backdrop-blur-md text-white font-black text-xs px-2.5 py-1 rounded-md uppercase tracking-wider">
                          👧 Girls & Women
                        </span>
                      )}
                    </div>

                    {event.prizePool && (
                      <div className="absolute bottom-3 right-3 bg-amber-500/95 text-slate-950 font-black text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-lg">
                        <Award className="w-3.5 h-3.5" />
                        {event.prizePool}
                      </div>
                    )}
                  </div>

                  {/* Body Details */}
                  <div className="p-6">
                    <h3 className="font-black text-lg text-white group-hover:text-emerald-400 transition-colors leading-snug">
                      {event.title}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {event.description}
                    </p>

                    <div className="mt-4 space-y-2 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="font-semibold">
                          {new Date(event.startDate).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          -{' '}
                          {new Date(event.endDate).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="truncate">{event.venue}, {event.city}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Eligibility: <span className="text-white font-medium">{event.ageCategory}</span></span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="p-6 pt-0">
                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-slate-500 block uppercase">Registration</span>
                      <span className="text-xs font-bold text-white">
                        {event.entryFee ? `₹${event.entryFee}` : 'Free Entry'}
                      </span>
                    </div>

                    {isPastEvent ? (
                      <span className="px-3.5 py-2 bg-slate-800 border border-slate-700 text-slate-400 font-bold rounded-xl text-xs">
                        Registration Closed
                      </span>
                    ) : (
                      <button
                        onClick={() => handleOpenRegister(event)}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/20 active:scale-95"
                      >
                        <span>Register Now</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
          );
        })()}
      </section>

      {/* Registration Modal */}
      <Modal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        title={activeEvent ? `Register: ${activeEvent.title}` : 'Event Registration'}
      >
        {regSuccess ? (
          <div className="text-center py-6">
            <div className="w-14 h-14 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/30">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-black text-white">Registration Confirmed!</h3>
            <p className="text-xs text-slate-300 mt-2 max-w-sm mx-auto">
              Your registration slot for <span className="text-white font-bold">{activeEvent?.title}</span> has been confirmed. You will receive an SMS and email with reporting guidelines.
            </p>
            <button
              onClick={() => setShowRegisterModal(false)}
              className="mt-6 px-6 py-2.5 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitRegistration} className="space-y-4">
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs">
              <p className="text-slate-400">Event:</p>
              <p className="font-bold text-white text-sm">{activeEvent?.title}</p>
              <p className="text-emerald-400 font-semibold mt-1">
                Venue: {activeEvent?.venue}, {activeEvent?.city}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Participant / Team Full Name *
              </label>
              <input
                type="text"
                required
                value={regForm.participantName}
                onChange={(e) => setRegForm({ ...regForm, participantName: e.target.value })}
                placeholder="Enter full name"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="98765 43210"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="player@example.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Age / Birth Year
                </label>
                <input
                  type="text"
                  value={regForm.age}
                  onChange={(e) => setRegForm({ ...regForm, age: e.target.value })}
                  placeholder="e.g. 17 years"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={regForm.category}
                  onChange={(e) => setRegForm({ ...regForm, category: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={regSubmitting}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
            >
              {regSubmitting ? 'Confirming Slot...' : 'Confirm Registration'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};

