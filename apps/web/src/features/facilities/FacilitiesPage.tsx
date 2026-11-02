import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api.js';
import { Badge } from '../../components/common/Badge.js';
import { MapPin, Phone, ShieldCheck, CheckCircle2, Star } from 'lucide-react';
import { CHENNAI_LOCALITIES } from '@sports-ghuru/shared';

export const FacilitiesPage: React.FC = () => {
  const [facilities, setFacilities] = useState<any[]>([]);
  const [locality, setLocality] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchFacilities = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (locality) params.set('locality', locality);
        const res = await api.get(`/facilities?${params.toString()}`);
        if (res.data.success) {
          setFacilities(res.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load facilities', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFacilities();
  }, [locality]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Badge variant="verified" className="mb-2">Chennai Turfs & Arenas</Badge>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Sports Grounds & Turfs in Chennai</h1>
          <p className="text-sm text-slate-400 mt-1">
            Discover bookable football astroturfs, badminton courts, cricket nets, and multi-sport complexes.
          </p>
        </div>

        {/* Filter */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 max-w-sm">
          <select
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
          >
            <option value="">All Chennai Localities</option>
            {CHENNAI_LOCALITIES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-900 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {facilities.map((fac) => (
              <div
                key={fac.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="sport">{fac.sport}</Badge>
                    <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {fac.rating}
                    </span>
                  </div>

                  <h3 className="font-bold text-lg text-white mb-1">{fac.name}</h3>
                  <span className="text-xs text-emerald-400 font-semibold block mb-3">{fac.facilityType}</span>

                  <p className="text-xs text-slate-400 flex items-center gap-2 mb-4">
                    <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>{fac.addressLine1}, {fac.locality}</span>
                  </p>

                  <div className="space-y-1.5 pt-3 border-t border-slate-800 text-xs text-slate-300">
                    {fac.amenities?.map((amenity: string) => (
                      <div key={amenity} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{amenity}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Rate From</span>
                    <span className="text-sm font-bold text-white">₹{fac.hourlyRateInr}/hr</span>
                  </div>

                  <a
                    href={`tel:${fac.contactPhone}`}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Venue
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

