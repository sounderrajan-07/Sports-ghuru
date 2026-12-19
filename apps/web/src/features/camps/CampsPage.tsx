import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import { useAuth } from '../../context/AuthContext.js';
import { useToast } from '../../context/ToastContext.js';
import { Sparkles, CheckCircle2 } from 'lucide-react';

export const CampsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [camps, setCamps] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCamp, setActiveCamp] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [regForm, setRegForm] = useState({
    participantName: '',
    phone: '',
    email: '',
    age: '',
  });

  useEffect(() => {
    const fetchCamps = async () => {
      try {
        const res = await api.get('/camps');
        if (res.data.success) {
          setCamps(res.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load camps', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCamps();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Badge variant="verified" className="mb-2">Holiday Coaching Clinics</Badge>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Youth Sports Camps in Chennai</h1>
          <p className="text-sm text-slate-400 mt-1">
            Intensive bootcamps, holiday vacation training programs, and masterclasses across Chennai.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-900 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {camps.map((camp) => (
              <div
                key={camp.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="sport">{camp.sport}</Badge>
                    <span className="text-xs font-bold text-emerald-400">₹{camp.feeInr} Total Camp Fee</span>
                  </div>

                  <h3 className="font-bold text-xl text-white mb-1">{camp.title}</h3>
                  <p className="text-xs text-slate-400 mb-4">By <strong className="text-slate-300">{camp.organizerName}</strong></p>

                  <p className="text-xs text-slate-300 leading-relaxed mb-6">{camp.description}</p>

                  <div className="grid grid-cols-2 gap-3 p-3 bg-slate-800/60 rounded-xl text-xs text-slate-300 mb-6">
                    <div>
                      <span className="text-slate-400 block text-xs uppercase font-bold">Schedule</span>
                      <span>{camp.startDate} to {camp.endDate}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs uppercase font-bold">Eligibility</span>
                      <span>{camp.ageGroup}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs uppercase font-bold">Venue</span>
                      <span>{camp.location}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs uppercase font-bold">Slots</span>
                      <span>{camp.registeredCount} / {camp.capacity} Booked</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    {camp.registeredCount >= camp.capacity ? 'Camp Full' : 'Registrations Open'}
                  </span>
                  <button
                    type="button"
                    disabled={camp.registeredCount >= camp.capacity}
                    onClick={() => {
                      setActiveCamp(camp);
                      setConfirmed(false);
                      setFormError(null);
                      setRegForm({
                        participantName: user?.fullName || '',
                        phone: user?.phone || '',
                        email: user?.email || '',
                        age: '',
                      });
                    }}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition-colors shadow-md"
                  >
                    {camp.registeredCount >= camp.capacity ? 'Slots Full' : 'Register For Camp'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(activeCamp)}
        onClose={() => setActiveCamp(null)}
        title={activeCamp ? `Register: ${activeCamp.title}` : 'Camp Registration'}
      >
        {confirmed ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white">Camp Slot Confirmed</h3>
            <p className="text-xs text-slate-300">
              {regForm.participantName} is registered for <strong className="text-white">{activeCamp?.title}</strong>.
            </p>
            <button
              type="button"
              onClick={() => setActiveCamp(null)}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!activeCamp) return;
              setFormError(null);
              setSubmitting(true);
              try {
                const res = await api.post(`/camps/${activeCamp.id}/register`, {
                  participantName: regForm.participantName.trim(),
                  phone: regForm.phone.trim(),
                  email: regForm.email.trim() || undefined,
                  age: regForm.age ? Number(regForm.age) : undefined,
                });
                if (res.data.success) {
                  const updatedCamp = res.data.data?.camp;
                  if (updatedCamp) {
                    setCamps((prev) => prev.map((c) => (c.id === updatedCamp.id ? updatedCamp : c)));
                  }
                  setConfirmed(true);
                  toast.success(res.data.message || 'Camp registration confirmed!');
                }
              } catch (err: any) {
                setFormError(err.response?.data?.error?.message || 'Could not complete camp registration.');
              } finally {
                setSubmitting(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            {formError && (
              <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 font-semibold">
                {formError}
              </div>
            )}
            <div>
              <label className="block font-bold text-slate-300 mb-1">Participant Full Name *</label>
              <input
                type="text"
                required
                value={regForm.participantName}
                onChange={(e) => setRegForm({ ...regForm, participantName: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Age</label>
                <input
                  type="number"
                  min={4}
                  max={75}
                  value={regForm.age}
                  onChange={(e) => setRegForm({ ...regForm, age: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-black"
            >
              {submitting ? 'Confirming Slot...' : 'Confirm Camp Registration'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};

