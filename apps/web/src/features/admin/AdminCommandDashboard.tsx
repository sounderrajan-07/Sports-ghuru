import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  FileText,
  GraduationCap,
  Radio,
  Server,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AdminSectionId } from './AdminShell.js';

export interface CommandCenterData {
  actionRequired: {
    pendingAcademies: number;
    pendingAthleteClaims: number;
    pendingCoaches?: number;
    pendingOfficials?: number;
    pendingScorers?: number;
    openContentReports?: number;
    openMatchReports?: number;
    unverifiedMatches: number;
    staleTrials24h: number;
    totalActionItems: number;
  };
  livePulse: {
    liveMatchesCount: number;
    liveMatches: Array<{
      id: string;
      sport: string;
      title: string;
      team1Name: string;
      team1ScoreDisplay: string;
      team2Name: string;
      team2ScoreDisplay: string;
      venue: string;
    }>;
    tournamentsToday: number;
    newRegistrationsToday: number;
    newRegistrationsWeek: number;
    articleViewsTotal: number;
  };
  kpis: {
    newsCount: number;
    allMatchesCount: number;
    liveMatchesCount: number;
    eventsCount: number;
    approvedAcademies: number;
    pendingAcademies: number;
    totalAcademies: number;
    totalUsers: number;
    totalAthletes: number;
    totalCoaches: number;
    tournamentsCount: number;
    totalTrials: number;
  };
  recentAudit: Array<{
    id: string;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    createdAt: string;
    user?: { fullName: string; role: string } | null;
  }>;
  systemHealth: {
    api: string;
    database: string;
    dbLatencyMs: number;
    uptimeSec: number;
  };
}

interface AdminCommandDashboardProps {
  data: CommandCenterData;
  onDrillDown: (section: AdminSectionId, filterHint?: string) => void;
}

export const AdminCommandDashboard: React.FC<AdminCommandDashboardProps> = ({ data, onDrillDown }) => {
  const { actionRequired, livePulse, kpis, recentAudit, systemHealth } = data;

  const actionQueue = [
    {
      label: 'Pending Academy Verifications',
      count: actionRequired.pendingAcademies,
      section: 'verification' as AdminSectionId,
      filter: 'ACADEMIES',
      Icon: Building2,
    },
    {
      label: 'Coaches / Officials / Scorers',
      count:
        (actionRequired.pendingCoaches ?? 0) +
        (actionRequired.pendingOfficials ?? 0) +
        (actionRequired.pendingScorers ?? 0),
      section: 'verification' as AdminSectionId,
      filter: 'COACHES',
      Icon: GraduationCap,
    },
    {
      label: 'Athlete Identity Claims',
      count: actionRequired.pendingAthleteClaims,
      section: 'verification' as AdminSectionId,
      filter: 'CLAIMS',
      Icon: UserCheck,
    },
    {
      label: 'Reported Content & Comments',
      count: actionRequired.openContentReports ?? 0,
      section: 'verification' as AdminSectionId,
      filter: 'REPORTS',
      Icon: ClipboardList,
    },
    {
      label: 'Unverified Results & Disputes',
      count: actionRequired.unverifiedMatches + (actionRequired.openMatchReports ?? 0),
      section: 'verification' as AdminSectionId,
      filter: 'DISPUTES',
      Icon: CheckCircle2,
    },
    {
      label: 'Trial Enquiries Unanswered >24h',
      count: actionRequired.staleTrials24h,
      section: 'verification' as AdminSectionId,
      filter: 'TRIALS_24H',
      Icon: CalendarCheck,
    },
  ];

  const kpiCards = [
    { label: 'Articles & News', value: kpis.newsCount, section: 'news' as AdminSectionId, Icon: FileText },
    { label: 'Scoring Matches', value: kpis.allMatchesCount, section: 'scores' as AdminSectionId, Icon: Radio },
    { label: 'Tournaments', value: kpis.tournamentsCount, section: 'tournaments' as AdminSectionId, Icon: Trophy },
    { label: 'Competitions', value: kpis.eventsCount, section: 'events' as AdminSectionId, Icon: Activity },
    { label: 'Approved Academies', value: kpis.approvedAcademies, section: 'academies' as AdminSectionId, filter: 'APPROVED', Icon: Building2 },
    { label: 'Pending Academies', value: kpis.pendingAcademies, section: 'academies' as AdminSectionId, filter: 'PENDING', Icon: AlertTriangle },
    { label: 'Registered Users', value: kpis.totalUsers, section: 'users' as AdminSectionId, Icon: Users },
    { label: 'Athletes', value: kpis.totalAthletes, section: 'athletes' as AdminSectionId, Icon: UserCheck },
    { label: 'Coaches', value: kpis.totalCoaches, section: 'coaches' as AdminSectionId, Icon: GraduationCap },
    { label: 'Trial Bookings', value: kpis.totalTrials, section: 'trials' as AdminSectionId, Icon: CalendarCheck },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Action Required Queue (First) */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#A3E635]" />
            <h2 className="text-sm sm:text-base font-black text-white">Action Required Queue</h2>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-black bg-[#064E3B] text-[#A3E635] tabular-nums">
            {actionRequired.totalActionItems} Open Items
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {actionQueue.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onDrillDown(item.section, item.filter)}
                className="text-left p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-[#10B981] transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                    <Icon className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1 tabular-nums">{item.count}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#10B981] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Live Pulse */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <h2 className="text-sm sm:text-base font-black text-white">Live Pulse</h2>
            </div>
            <button
              type="button"
              onClick={() => onDrillDown('scores', 'LIVE')}
              className="text-xs font-bold text-[#10B981] hover:underline"
            >
              View Matches ({livePulse.liveMatchesCount} Live)
            </button>
          </div>

          {livePulse.liveMatches.length === 0 ? (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-xs text-slate-400">
              No matches are currently <strong className="text-white">LIVE</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {livePulse.liveMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onDrillDown('scores', 'LIVE')}
                  className="text-left p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-red-500/50 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase text-red-400 mb-1">
                    <span>{m.sport} • LIVE</span>
                    <span className="text-slate-400 truncate max-w-[120px]">{m.venue}</span>
                  </div>
                  <div className="text-xs font-bold text-white flex justify-between gap-2">
                    <span className="truncate">{m.team1Name}</span>
                    <span className="text-[#10B981] tabular-nums shrink-0">{m.team1ScoreDisplay}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-300 flex justify-between gap-2 mt-0.5">
                    <span className="truncate">{m.team2Name}</span>
                    <span className="tabular-nums shrink-0">{m.team2ScoreDisplay}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => onDrillDown('tournaments')}
            className="text-left p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-[#10B981]"
          >
            <div className="text-[11px] font-bold uppercase text-slate-400">Ongoing Tournaments</div>
            <div className="text-xl font-black text-white mt-0.5 tabular-nums">{livePulse.tournamentsToday}</div>
          </button>
          <button
            type="button"
            onClick={() => onDrillDown('users')}
            className="text-left p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-[#10B981]"
          >
            <div className="text-[11px] font-bold uppercase text-slate-400">New Users (Today / 7d)</div>
            <div className="text-xl font-black text-[#10B981] mt-0.5 tabular-nums">
              {livePulse.newRegistrationsToday} <span className="text-xs text-slate-400 font-bold">/ {livePulse.newRegistrationsWeek}</span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onDrillDown('news')}
            className="col-span-2 lg:col-span-1 text-left p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-[#10B981] flex items-center justify-between"
          >
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Total Article Views</div>
              <div className="text-xl font-black text-white mt-0.5 tabular-nums">{livePulse.articleViewsTotal}</div>
            </div>
            <Eye className="w-5 h-5 text-[#10B981]" />
          </button>
        </div>
      </section>

      {/* 3. Drill-Down KPIs */}
      <section>
        <h2 className="text-sm sm:text-base font-black text-white mb-3">Platform Inventory (Click to Drill Down)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {kpiCards.map((k) => {
            const Icon = k.Icon;
            return (
              <button
                key={k.label}
                type="button"
                onClick={() => onDrillDown(k.section, k.filter)}
                className="text-left bg-slate-900 border border-slate-800 hover:border-[#10B981] rounded-2xl p-4 transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                  <span className="truncate">{k.label}</span>
                  <Icon className="w-4 h-4 text-[#10B981] shrink-0" />
                </div>
                <div className="text-2xl font-black text-white mt-1.5 tabular-nums">{k.value}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Recent Audit Activity & Real System Health */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#10B981]" /> Recent Audit Activity
            </h2>
            <button
              type="button"
              onClick={() => onDrillDown('audit-logs')}
              className="text-xs font-bold text-[#10B981] hover:underline"
            >
              All Logs
            </button>
          </div>

          {recentAudit.length === 0 ? (
            <p className="text-xs text-slate-400">No audit entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800 text-xs">
              {recentAudit.slice(0, 8).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-black text-white">{log.action}</span>{' '}
                    <span className="text-slate-400">on {log.resourceType}</span>
                    {log.user?.fullName && (
                      <span className="text-[#10B981] font-semibold"> • by {log.user.fullName}</span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-[#10B981]" /> System Health (Live Checks)
          </h2>
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-[#10B981]" /> Express API
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black">
              {systemHealth.api}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#10B981]" /> PostgreSQL
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black tabular-nums">
              {systemHealth.database} ({systemHealth.dbLatencyMs}ms)
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold">Process Uptime</span>
            <span className="text-white font-black tabular-nums">{systemHealth.uptimeSec}s</span>
          </div>
        </div>
      </section>
    </div>
  );
};
