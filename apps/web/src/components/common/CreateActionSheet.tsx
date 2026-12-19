import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../ui/BottomSheet.js';
import { Building2, CalendarPlus, GraduationCap, ShieldPlus, Trophy, UserCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';

interface CreateActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * 'sheet' (default): bottom sheet on phones, centred dialog on desktop —
   * used by MobileBottomNav. 'dropdown': anchored panel under the navbar —
   * used by the desktop header Create button, where a full-screen modal
   * covering the page being viewed is the wrong pattern.
   */
  placement?: 'sheet' | 'dropdown';
}

export const CreateActionSheet: React.FC<CreateActionSheetProps> = ({ isOpen, onClose, placement = 'sheet' }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isOpen || placement !== 'dropdown') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, placement, onClose]);

  const go = (to: string, requiresAuth = true) => {
    onClose();
    if (requiresAuth && !isAuthenticated) {
      navigate('/login');
      return;
    }
    navigate(to);
  };

  const courseDest =
    user?.role === 'COACH' ? '/coach-portal?tab=courses' : '/academy-portal?tab=courses';

  const items = [
    {
      title: 'Create Match',
      desc: 'Start 7-sport scoring & lineups',
      Icon: CalendarPlus,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/35',
      onClick: () => go('/matches/new'),
    },
    {
      title: 'Create Team',
      desc: 'Build squad, kit & phone invites',
      Icon: ShieldPlus,
      accent: 'text-blue-400 bg-blue-500/15 border-blue-500/35',
      onClick: () => go('/matches?create=team'),
    },
    {
      title: 'Host Tournament',
      desc: 'Fixtures, venues & standings',
      Icon: Trophy,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/35',
      onClick: () => go('/organiser-portal'),
    },
    {
      title: 'Register Athlete',
      desc: 'Verified profile, QR ID & stats',
      Icon: UserCheck,
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/35',
      onClick: () => (isAuthenticated ? go('/athletes/me', false) : go('/register', false)),
    },
    {
      title: 'List Academy',
      desc: 'Register training hub & trials',
      Icon: Building2,
      accent: 'text-purple-400 bg-purple-500/15 border-purple-500/35',
      onClick: () => go('/list-your-academy', false),
    },
    {
      title: 'Create Training Course',
      desc: 'Syllabus, schedule & admissions',
      Icon: GraduationCap,
      accent: 'text-emerald-300 bg-teal-500/15 border-teal-500/35',
      onClick: () => go(courseDest),
    },
  ];

  const renderItems = (compact: boolean) => (
    <>
      {items.map((item) => {
        const Icon = item.Icon;
        return (
          <button
            key={item.title}
            type="button"
            onClick={item.onClick}
            className={`touch-target ${compact ? 'p-3' : 'p-4'} rounded-2xl bg-brand-navy hover:bg-brand-elevated border border-slate-800 hover:border-blue-500/50 text-left flex items-start gap-3 transition-all`}
          >
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.accent}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black text-white">{item.title}</div>
              <div className="text-xs text-slate-400 mt-0.5 leading-snug">{item.desc}</div>
            </div>
          </button>
        );
      })}
    </>
  );

  if (placement === 'dropdown') {
    if (!isOpen) return null;
    return (
      <>
        <div className="fixed inset-0 z-[65] bg-slate-950/50" onClick={onClose} aria-hidden="true" />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create on Sports Ghuru"
          className="animate-modal-spring absolute right-3 sm:right-6 lg:right-8 top-full mt-2 z-[70] w-[min(34rem,calc(100vw-1.5rem))] max-w-full rounded-2xl bg-brand-card border border-slate-700/80 shadow-2xl overflow-hidden"
          style={{ transformOrigin: 'top right' }}
        >
          <div className="px-4 py-3 bg-brand-navy border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">Create on Sports Ghuru</h3>
              <p className="text-xs text-slate-400 truncate mt-0.5">Launch a match, team, tournament, profile or course</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close create menu"
              className="touch-target flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 p-3">{renderItems(true)}</div>
        </div>
      </>
    );
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Create on Sports Ghuru"
      subtitle="Launch a match, team, tournament, athlete profile, or training program"
      maxWidthClass="md:max-w-xl"
    >
      {/* 1 column on small phones (readable list), 2 columns from 475px up so
          all six actions fit without a long scroll on larger screens. */}
      <div className="grid grid-cols-1 xs:grid-cols-2 gap-3">{renderItems(false)}</div>
    </BottomSheet>
  );
};
