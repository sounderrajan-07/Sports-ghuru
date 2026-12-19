import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { EmptyState } from '../../components/ui/States.js';
import { CardGridSkeleton } from '../../components/ui/Skeleton.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { SearchBar } from '../../components/ui/SearchBar.js';
import {
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';

export const CoursesPage: React.FC = () => {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sport, setSport] = useState('ALL');
  const [level, setLevel] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport !== 'ALL') params.set('sport', sport);
        if (level !== 'ALL') params.set('level', level);
        if (search.trim()) params.set('search', search.trim());
        const res = await api.get(`/courses?${params.toString()}`);
        if (res.data.success) setCourses(res.data.data || []);
      } catch {
        setCourses([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sport, level, search]);

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <PageHeader
          kicker="Sports Ghuru • Academy & Coach Programs"
          title="Training Courses & Skill Bootcamps"
          subtitle="Structured multi-week courses designed by verified coaches and accredited sports academies."
          actions={
            <Link
              to="/academy-portal"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
            >
              <GraduationCap className="w-4 h-4" /> Host a Course
            </Link>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6">
            <SearchBar value={search} onChange={setSearch} placeholder="Search courses by title, skill, sport..." />
          </div>
          <div className="md:col-span-3">
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="ALL">All Sports</option>
              {SCORING_SPORTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="ALL">All Skill Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Elite">Elite</option>
              <option value="High Performance">High Performance</option>
            </select>
          </div>
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : courses.length === 0 ? (
          <EmptyState
            title="No Training Courses Published Yet"
            description="Verified academies and coaches can publish structured training programs from their portal."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((c) => (
              <Link
                key={c.id}
                to={`/courses/${c.id}`}
                className="bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-3xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 text-xs font-black uppercase">
                      {c.sport} • {c.level}
                    </span>
                    <span className="text-xs font-black text-emerald-400">₹{c.feeInr}</span>
                  </div>
                  <h2 className="text-base font-black text-white leading-snug">{c.title}</h2>
                  {c.description && <p className="text-xs text-slate-400 line-clamp-2">{c.description}</p>}
                  <div className="flex flex-wrap gap-2 text-xs text-slate-300 pt-1">
                    {c.academy && (
                      <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                        <Building2 className="w-3.5 h-3.5" /> {c.academy.name}
                      </span>
                    )}
                    {c.coach && (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                        <UserCheck className="w-3.5 h-3.5" /> {c.coach.fullName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {c.durationWeeks} weeks • {c.sessionsCount} sessions
                  </span>
                  <span className="font-bold text-emerald-400">{c.seatsLeft} seats left →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CourseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadCourse = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/courses/${id}`);
      if (res.data.success) setCourse(res.data.data);
    } catch {
      setCourse(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadCourse();
  }, [id]);

  const handleEnrol = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await api.post(`/courses/${id}/enrol`);
      if (res.data.success) {
        setMsg('Successfully enrolled! Track your module progress below.');
        await loadCourse();
      }
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Unable to enrol in course');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteModule = async (pct: number) => {
    if (!course?.viewerEnrolment) return;
    setBusy(true);
    setErr('');
    try {
      await api.patch(`/courses/enrolments/${course.viewerEnrolment.id}/progress`, { progressPct: pct });
      setMsg(`Progress saved: ${pct}%`);
      await loadCourse();
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Unable to update progress');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-midnight flex items-center justify-center text-slate-400 text-sm">
        Loading training course...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-brand-midnight flex flex-col items-center justify-center px-4 text-center">
        <EmptyState title="Course Not Found" description="This training course may have been archived or removed." />
        <Link to="/courses" className="mt-4 text-xs font-bold text-emerald-400 hover:underline">
          ← Back to Courses
        </Link>
      </div>
    );
  }

  const enrolment = course.viewerEnrolment;

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-24">
      <div className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        <Link to="/courses" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
          <ChevronLeft className="w-4 h-4" /> Back to Training Courses
        </Link>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/35 text-xs font-black uppercase">
              {course.sport} • {course.level} • {course.ageGroup}
            </span>
            <span className="text-xl font-black text-emerald-400">₹{course.feeInr}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white">{course.title}</h1>
          {course.description && <p className="text-sm text-slate-300 leading-relaxed">{course.description}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-500 font-bold uppercase text-xs">Duration</div>
              <div className="font-black text-white mt-0.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" /> {course.durationWeeks} weeks ({course.sessionsCount} sessions)
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-500 font-bold uppercase text-xs">Schedule</div>
              <div className="font-black text-white mt-0.5">{course.scheduleSummary}</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-500 font-bold uppercase text-xs">Seats</div>
              <div className="font-black text-amber-400 mt-0.5 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {course.enrolledCount}/{course.maxSeats} Enrolled ({course.seatsLeft} left)
              </div>
            </div>
          </div>

          {(course.academy || course.coach) && (
            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              {course.academy && (
                <Link
                  to={`/academies/${course.academy.slug}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-cyan-300 font-bold"
                >
                  <Building2 className="w-3.5 h-3.5" /> {course.academy.name}
                  {course.academy.verificationStatus === 'APPROVED' && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                </Link>
              )}
              {course.coach && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-amber-300 font-bold">
                  <UserCheck className="w-3.5 h-3.5" /> Coach: {course.coach.fullName} ({course.coach.city})
                </span>
              )}
            </div>
          )}

          {msg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {msg}
            </div>
          )}
          {err && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
              {err}
            </div>
          )}

          {enrolment ? (
            <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/35 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-black text-emerald-300">
                    Enrolled ({enrolment.status}) — Progress: {enrolment.progressPct}%
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap gap-3">
                    <span>Attendance: {enrolment.attendanceCount || 0}/{course.sessionsCount} sessions</span>
                    <span>Fee: <strong className={enrolment.paymentStatus === 'PAID' || enrolment.paymentStatus === 'WAIVED' ? 'text-emerald-300' : 'text-amber-300'}>{enrolment.paymentStatus || 'PENDING'}</strong></span>
                    {enrolment.certificateCode && (
                      <span className="text-cyan-300 font-black">Certificate: {enrolment.certificateCode}</span>
                    )}
                  </div>
                </div>
                {enrolment.status !== 'COMPLETED' && (
                  <div className="flex flex-wrap gap-2 items-center">
                    {[25, 50, 75, 90].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        disabled={busy}
                        onClick={() => handleCompleteModule(pct)}
                        className={`px-3 py-1 rounded-lg font-black border ${
                          enrolment.progressPct >= pct
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                    <span className="text-xs text-slate-400">Coach certifies 100%</span>
                  </div>
                )}
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all" style={{ width: `${enrolment.progressPct}%` }} />
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy || course.seatsLeft <= 0}
              onClick={handleEnrol}
              className="min-h-[46px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm disabled:opacity-50"
            >
              {course.seatsLeft <= 0 ? 'Batch Full' : busy ? 'Enrolling...' : 'Enrol in Training Course'}
            </button>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-3">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-400" /> Course Curriculum &amp; Modules
          </h2>
          {Array.isArray(course.curriculum) && course.curriculum.length > 0 ? (
            <div className="space-y-2">
              {course.curriculum.map((mod: string, idx: number) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span>{mod}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Detailed curriculum provided on induction day.</p>
          )}
        </div>
      </div>
    </div>
  );
};
