import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  Trophy,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';

export const TournamentDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();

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

  useEffect(() => {
    const fetchTournament = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/tournaments/${slug}`);
        if (res.data.success) {
          const t = res.data.data;
          setTournament(t);
          if (t.categories?.length > 0) {
            setCategory(t.categories[0]);
          }
        }
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Tournament not found');
      } finally {
        setLoading(false);
      }
    };

    if (slug) fetchTournament();
  }, [slug]);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400" />
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-20 text-center">
        <h2 className="text-2xl font-bold text-white">Tournament Not Found</h2>
        <Link to="/tournaments" className="mt-4 inline-block text-blue-400 underline text-xs">
          Return to Tournaments
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Link
            to="/tournaments"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tournaments Directory
          </Link>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="sport">{tournament.sport}</Badge>
              <Badge variant="verified">Official Tournament</Badge>
              <span className="text-xs font-bold text-emerald-400">
                {tournament.entryFeeInr === 0 ? 'FREE ENTRY' : `₹${tournament.entryFeeInr} Registration Fee`}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white">{tournament.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Organized by <strong className="text-slate-300">{tournament.organizerName}</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-slate-800/60 rounded-2xl border border-slate-700/80 text-xs">
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-blue-400" />
              <div>
                <span className="text-slate-400 block font-semibold">Tournament Dates</span>
                <span className="text-white font-bold">{tournament.startDate} to {tournament.endDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-emerald-400" />
              <div>
                <span className="text-slate-400 block font-semibold">Match Venue</span>
                <span className="text-white font-bold">{tournament.venue}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-amber-400" />
              <div>
                <span className="text-slate-400 block font-semibold">Registration Capacity</span>
                <span className="text-white font-bold">{tournament.registeredCount} / {tournament.maxParticipants} Registered</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white">Tournament Overview & Details</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{tournament.description}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Available Categories</h3>
            <div className="flex flex-wrap gap-2">
              {tournament.categories?.map((c: string) => (
                <span key={c} className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white">
                  {c}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs text-slate-400 block">Registration Deadline:</span>
              <span className="text-sm font-bold text-amber-400">{tournament.registrationDeadline}</span>
            </div>

            <button
              onClick={() => {
                setRegisterSuccess(false);
                setRegisterModalOpen(true);
              }}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-black text-sm rounded-xl transition-all shadow-lg shadow-blue-500/25"
            >
              Register Team / Athlete
            </button>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      <Modal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        title="Tournament Registration"
        subtitle={tournament.title}
      >
        {registerSuccess ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h4 className="text-lg font-bold text-white">Successfully Registered!</h4>
            <p className="text-xs text-slate-300 max-w-sm mx-auto">
              Your entry for <strong className="text-white">{teamOrParticipantName}</strong> has been registered. The fixture schedules will be sent to your email.
            </p>
            <button
              onClick={() => setRegisterModalOpen(false)}
              className="w-full py-2.5 bg-blue-600 text-white font-bold rounded-xl text-xs"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4 text-xs text-left">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Team or Participant Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Marina Colts U-14 or Athlete Name"
                value={teamOrParticipantName}
                onChange={(e) => setTeamOrParticipantName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Select Event Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {tournament.categories?.map((c: string) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Contact Mobile *</label>
                <input
                  type="tel"
                  required
                  placeholder="9840112233"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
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
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={registerLoading}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 text-white font-bold rounded-xl transition-all shadow-md disabled:opacity-50"
              >
                {registerLoading ? 'Confirming Entry...' : `Confirm Registration (₹${tournament.entryFeeInr})`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

