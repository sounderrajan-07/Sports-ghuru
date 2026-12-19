import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BottomSheet } from '../ui/BottomSheet.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  Bell,
  Calendar,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  ShieldPlus,
  Trophy,
  UserCheck,
} from 'lucide-react';

interface UserDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

export const UserDrawer: React.FC<UserDrawerProps> = ({ isOpen, onClose, onOpenSettings }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const portalHref =
    user?.role === 'ACADEMY_OWNER' || user?.role === 'ACADEMY_STAFF'
      ? '/academy-portal'
      : user?.role === 'COACH'
      ? '/coach-portal'
      : user?.role === 'TOURNAMENT_ORGANISER'
      ? '/organiser-portal'
      : user?.role === 'SCORER'
      ? '/scorer'
      : user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN'
      ? '/admin'
      : '/athletes/me';

  const navItems = [
    { label: 'My Profile & Studio', to: portalHref, Icon: UserCheck, color: 'text-emerald-400' },
    { label: 'Notifications', to: '/notifications', Icon: Bell, color: 'text-cyan-400' },
    { label: 'My Teams', to: '/matches?tab=teams', Icon: ShieldPlus, color: 'text-blue-400' },
    { label: 'My Matches', to: '/matches?tab=matches', Icon: Calendar, color: 'text-emerald-300' },
    { label: 'My Tournaments', to: user?.role === 'TOURNAMENT_ORGANISER' ? '/organiser-portal' : '/tournaments', Icon: Trophy, color: 'text-amber-400' },
  ];

  const handleLogout = async () => {
    await logout();
    onClose();
    navigate('/');
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isAuthenticated ? user?.fullName || 'Sports Ghuru Account' : 'Sports Ghuru Account'}
      subtitle={
        isAuthenticated
          ? `${user?.role === 'PARENT' ? 'Athlete / Player' : String(user?.role || '').replace(/_/g, ' ')} • ${user?.email || ''}`
          : 'Sign in or create your multi-sport identity'
      }
      maxWidthClass="md:max-w-md"
    >
      {!isAuthenticated ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/login"
              onClick={onClose}
              className="touch-target flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-white text-xs font-black"
            >
              Log In
            </Link>
            <Link
              to="/register"
              onClick={onClose}
              className="touch-target flex items-center justify-center rounded-xl bg-blue-600 text-white text-xs font-black"
            >
              Sign Up
            </Link>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="touch-target w-full px-4 py-2.5 rounded-xl bg-brand-navy border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2.5"
          >
            <Settings className="w-4 h-4 text-emerald-400" /> Personalize Area &amp; Sports Settings
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.Icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={onClose}
                className="touch-target w-full px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-elevated border border-slate-800 text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-3 transition-colors"
              >
                <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {user?.role === 'ACADEMY_OWNER' && (
            <Link
              to="/academy-portal"
              onClick={onClose}
              className="touch-target w-full px-4 py-2.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-xs sm:text-sm font-black text-blue-200 flex items-center gap-3"
            >
              <LayoutDashboard className="w-4 h-4 text-blue-400" /> Academy OS Portal
            </Link>
          )}

          {(user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
            <Link
              to="/admin"
              onClick={onClose}
              className="touch-target w-full px-4 py-2.5 rounded-xl bg-amber-600/20 border border-amber-500/40 text-xs sm:text-sm font-black text-amber-200 flex items-center gap-3"
            >
              <Shield className="w-4 h-4 text-amber-400" /> Admin Gateway
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="touch-target w-full px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-elevated border border-slate-800 text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-3"
          >
            <Settings className="w-4 h-4 text-slate-400" /> Settings &amp; Feed Preferences
          </button>

          <div className="pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleLogout}
              className="touch-target w-full px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs sm:text-sm font-black text-red-300 flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Log Out
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
