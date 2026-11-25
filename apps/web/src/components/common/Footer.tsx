import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Mail, Phone, MapPin, ShieldCheck, Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 pt-16 pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-emerald-400 p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
              <span className="text-2xl font-black text-white">
                SPORTS<span className="text-emerald-400">GHURU</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Discover Your Game. Build Your Future. Chennai&apos;s trusted platform for sports discovery, verified academy management, trial bookings, and youth tournaments.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold bg-emerald-950/40 border border-emerald-800/40 px-3 py-1.5 rounded-lg w-fit">
              <ShieldCheck className="w-4 h-4" />
              100% Verified Sports Academies & Certified Coaches
            </div>
          </div>

          {/* Sports Categories */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Top Sports</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/academies?sport=Cricket" className="hover:text-white transition-colors">Cricket Academies</Link></li>
              <li><Link to="/academies?sport=Football" className="hover:text-white transition-colors">Football Academies</Link></li>
              <li><Link to="/academies?sport=Badminton" className="hover:text-white transition-colors">Badminton Arenas</Link></li>
              <li><Link to="/academies?sport=Tennis" className="hover:text-white transition-colors">Tennis Coaching</Link></li>
              <li><Link to="/academies?sport=Swimming" className="hover:text-white transition-colors">Swimming Classes</Link></li>
              <li><Link to="/academies?sport=Chess" className="hover:text-white transition-colors">Chess Academies</Link></li>
            </ul>
          </div>

          {/* Chennai Localities */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Chennai Areas</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/academies?locality=Anna+Nagar" className="hover:text-white transition-colors">Anna Nagar</Link></li>
              <li><Link to="/academies?locality=Velachery" className="hover:text-white transition-colors">Velachery</Link></li>
              <li><Link to="/academies?locality=Adyar" className="hover:text-white transition-colors">Adyar & Besant Nagar</Link></li>
              <li><Link to="/academies?locality=T.+Nagar" className="hover:text-white transition-colors">T. Nagar & Nungambakkam</Link></li>
              <li><Link to="/academies?locality=Mogappair" className="hover:text-white transition-colors">Mogappair & Ambattur</Link></li>
              <li><Link to="/academies?locality=OMR" className="hover:text-white transition-colors">OMR & Perungudi</Link></li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Get in Touch</h4>
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                Anna Nagar, Chennai, TN 600040
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                +91 98401 12233
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                support@sportsghuru.in
              </p>
            </div>
            <div className="mt-5">
              <Link
                to="/list-your-academy"
                className="inline-block text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 rounded-lg transition-colors border border-slate-700"
              >
                Join as Academy Partner
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} Sports Ghuru Technologies Pvt Ltd. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-white cursor-pointer">Privacy & Child Protection Policy</span>
            <span className="hover:text-white cursor-pointer">Terms of Service</span>
            <span className="hover:text-white cursor-pointer">Child Safety Standards</span>
            <Link to="/admin" className="text-slate-600 hover:text-slate-400">
              Admin Gateway
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

