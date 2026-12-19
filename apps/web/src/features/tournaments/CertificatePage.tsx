import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy, Award, Medal, ShieldCheck, Printer, ArrowLeft, BadgeCheck } from 'lucide-react';

const TYPE_META = {
  CHAMPION: { label: 'Champion', icon: Trophy, accent: 'text-amber-500', ring: 'border-amber-400' },
  RUNNER_UP: { label: 'Runner-Up', icon: Medal, accent: 'text-slate-400', ring: 'border-slate-300' },
  PARTICIPANT: { label: 'Participation', icon: Award, accent: 'text-emerald-600', ring: 'border-emerald-600' },
} as const;

/**
 * Public, printable tournament certificate.
 * Data + tamper-evident code come from the API; the code can be re-verified
 * at /tournaments/certificates/verify?code=...
 */
export const CertificatePage: React.FC = () => {
  const { slug, registrationId } = useParams<{ slug: string; registrationId: string }>();
  const [cert, setCert] = useState<any | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/tournaments/${slug}/certificate/${registrationId}`);
        if (cancelled) return;
        if (res.data.success) {
          setCert(res.data.data);
          const v = await api.get('/tournaments/certificates/verify', {
            params: { code: res.data.data.certCode },
          });
          if (!cancelled) setVerified(Boolean(v.data?.data?.valid));
        } else {
          setError('Certificate not found.');
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.error?.message || 'Certificate could not be loaded.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, registrationId]);

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-3 px-4">
        <p className="text-lg font-bold text-white">Certificate unavailable</p>
        <p className="text-sm text-slate-400">{error}</p>
        <Link to="/tournaments" className="text-sm font-bold text-emerald-400 hover:underline">Back to tournaments</Link>
      </div>
    );
  }

  if (!cert) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400" />
      </div>
    );
  }

  const meta = TYPE_META[cert.certificateType as keyof typeof TYPE_META] || TYPE_META.PARTICIPANT;
  const Icon = meta.icon;
  const dateRange =
    cert.startDate && cert.endDate && cert.startDate !== cert.endDate
      ? `${cert.startDate} to ${cert.endDate}`
      : cert.startDate || cert.endDate || '';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between print:hidden">
          <Link to={`/tournaments/${slug}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" /> Back to tournament
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        </div>

        <div className={`bg-white text-slate-900 rounded-2xl border-4 ${meta.ring} shadow-2xl px-6 py-10 sm:px-12 text-center space-y-5`}>
          <div className="flex items-center justify-center gap-2 text-emerald-700 font-black tracking-widest text-sm uppercase">
            <Trophy className="w-5 h-5" /> Sports Ghuru
          </div>
          <div className={`mx-auto w-fit p-3 rounded-full bg-slate-100 ${meta.accent}`}>
            <Icon className="w-10 h-10" />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-500">Certificate of {meta.label}</p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-black leading-tight">{cert.participantName}</h1>
            <p className="mt-3 text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              {cert.certificateType === 'PARTICIPANT'
                ? `participated in the ${cert.category} category of`
                : `won the ${cert.category} category of`}
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-extrabold text-emerald-800">{cert.tournamentTitle}</p>
            <p className="mt-2 text-sm text-slate-600">
              {cert.sport} · {cert.venue}, {cert.city}
              {dateRange ? ` · ${dateRange}` : ''}
            </p>
          </div>
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span className="font-mono font-bold tracking-wider select-all">{cert.certCode}</span>
            <span className={`inline-flex items-center gap-1.5 font-bold ${verified ? 'text-emerald-700' : 'text-slate-500'}`}>
              {verified === null ? (
                'Verifying…'
              ) : verified ? (
                <>
                  <BadgeCheck className="w-4 h-4" /> Verified on Sports Ghuru
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" /> Verification unavailable
                </>
              )}
            </span>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-500 print:hidden">
          Anyone can verify this certificate with code <span className="font-mono font-bold text-slate-300">{cert.certCode}</span> on Sports Ghuru.
        </p>
      </div>
    </div>
  );
};
