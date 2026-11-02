import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { Calendar, MapPin, Users, Sparkles, CheckCircle2 } from 'lucide-react';

export const CampsPage: React.FC = () => {
  const [camps, setCamps] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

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
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Schedule</span>
                      <span>{camp.startDate} to {camp.endDate}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Eligibility</span>
                      <span>{camp.ageGroup}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Venue</span>
                      <span>{camp.location}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Slots</span>
                      <span>{camp.registeredCount} / {camp.capacity} Booked</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Registrations Open
                  </span>
                  <button
                    onClick={() => alert(`Enquiry registered for ${camp.title}. Organizer will contact you!`)}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors shadow-md"
                  >
                    Register For Camp
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

