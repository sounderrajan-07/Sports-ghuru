import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { TrustBadge } from '../common/TrustBadge.js';
import { Route, Target, TrendingUp, CalendarCheck2, Dumbbell, GraduationCap, Languages } from 'lucide-react';

/**
 * Monthly Pathway Report — turns Player DNA + scoring + attendance into a
 * parent/coach-readable monthly summary with an explainable trial-readiness
 * score. English/Tamil toggle; free for athletes (never paywalled).
 */
export const PathwayReportCard: React.FC = () => {
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [lang, setLang] = useState<'en' | 'ta'>('en');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/athletes/me/pathway');
        if (!cancelled && res.data?.success) setReport(res.data.data);
        else if (!cancelled) setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="lg:col-span-12 bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <p className="text-slate-400 text-sm">Building your pathway report…</p>
      </div>
    );
  }
  if (failed || !report) {
    return (
      <div className="lg:col-span-12 bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <p className="text-slate-400 text-sm">Your monthly pathway report will appear after your first recorded matches are synced.</p>
      </div>
    );
  }

  const ta = lang === 'ta';
  const readinessColor =
    report.trialReadiness >= 75 ? 'bg-emerald-500' : report.trialReadiness >= 50 ? 'bg-sky-500' : 'bg-amber-500';

  return (
    <div className="lg:col-span-12 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Route className="w-5 h-5 text-emerald-400" />
            {ta ? 'மாதாந்திர முன்னேற்ற அறிக்கை' : 'Monthly Pathway Report'}
            <span className="text-xs font-bold text-slate-400">{report.month} · {report.sport}</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            {ta ? report.summaryTa : report.summaryEn}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TrustBadge trust={report.trust} lang={lang} />
          <button
            type="button"
            onClick={() => setLang(ta ? 'en' : 'ta')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 hover:border-emerald-500/50"
          >
            <Languages className="w-3.5 h-3.5" />
            {ta ? 'English' : 'தமிழ்'}
          </button>
        </div>
      </div>

      {/* Trial readiness */}
      <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-black uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-emerald-400" />
            {ta ? 'டிரையல் தயார்நிலை' : 'Trial readiness'}
          </span>
          <span className="text-lg font-black text-white tabular-nums">{report.trialReadiness}/100</span>
        </div>
        <div className="mt-2 h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div className={`h-full rounded-full ${readinessColor}`} style={{ width: `${report.trialReadiness}%` }} />
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5">{report.readinessBand}</p>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(report.readinessFactors || []).map((f: any) => (
            <div key={f.label} className="flex items-center justify-between gap-2 text-[11px] bg-slate-900 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-300">
                {f.label}
                <span className="block text-slate-500">{f.detail}</span>
              </span>
              <span className="font-black text-emerald-300 tabular-nums shrink-0">{f.points}/{f.max}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Strengths / weaknesses */}
        <div className="space-y-3">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wide text-emerald-300 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" /> {ta ? 'பலங்கள்' : 'Strengths'}
            </h4>
            {report.strengths?.length ? (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {report.strengths.map((s: any) => (
                  <span key={s.label} className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-[11px] font-bold">
                    {s.label} · {s.score}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1.5">{ta ? '5+ போட்டிகளுக்குப் பிறகு Player DNA கிடைக்கும்.' : 'Player DNA needs 5+ recorded matches to highlight strengths.'}</p>
            )}
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wide text-amber-300 flex items-center gap-1.5">
              <Target className="w-4 h-4" /> {ta ? 'மேம்படுத்த வேண்டியவை' : 'Focus areas'}
            </h4>
            {report.weaknesses?.length ? (
              <div className="space-y-1.5 mt-2">
                {report.weaknesses.map((w: any) => (
                  <div key={w.label} className="flex items-center justify-between gap-2 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2">
                    <span className="text-slate-200 text-[11px] font-bold">{w.label}</span>
                    <span className="text-amber-300 text-[11px] font-black tabular-nums">{w.score}/100</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1.5">{ta ? 'போதுமான தரவு இல்லை.' : 'Not enough data yet — keep playing recorded matches.'}</p>
            )}
          </div>
          {report.attendance && (
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <CalendarCheck2 className="w-4 h-4 text-sky-400" />
              <span>
                {ta ? 'வருகை நிலைத்தன்மை' : 'Attendance consistency'}:{' '}
                <strong className="text-white">
                  {report.attendance.presentRate !== null ? `${report.attendance.presentRate}% (${report.attendance.sessions} sessions)` : report.attendance.label}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {report.recommendedDrill && (
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <h4 className="text-xs font-black uppercase tracking-wide text-sky-300 flex items-center gap-1.5">
                <Dumbbell className="w-4 h-4" /> {ta ? 'இந்த மாத பயிற்சி கவனம்' : 'Recommended focus drill'}
              </h4>
              <p className="text-xs text-slate-200 mt-1.5">{ta ? report.recommendedDrill.focusTa : report.recommendedDrill.focusEn}</p>
            </div>
          )}
          {report.recommendedCourse && (
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <h4 className="text-xs font-black uppercase tracking-wide text-emerald-300 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" /> {ta ? 'பரிந்துரைக்கப்பட்ட பயிற்சி வகுப்பு' : 'Recommended course'}
              </h4>
              <Link to={report.recommendedCourse.url} className="block mt-1.5 group">
                <span className="text-sm font-bold text-white group-hover:text-emerald-300">{report.recommendedCourse.title}</span>
                <span className="block text-[11px] text-slate-400">
                  {report.recommendedCourse.level} · {report.recommendedCourse.durationWeeks} weeks · {report.recommendedCourse.sessionsCount} sessions · ₹{report.recommendedCourse.feeInr}
                </span>
              </Link>
            </div>
          )}
          {report.formTrend?.length > 0 && (
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <h4 className="text-xs font-black uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" /> {ta ? 'பாரம் போக்கு (மாதம்)' : 'Form trend by month'}
              </h4>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {report.formTrend.map((t: any) => (
                  <span key={t.month} className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 tabular-nums">
                    {t.month}: <strong className="text-white">{t.value}</strong> ({t.matches} matches)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
