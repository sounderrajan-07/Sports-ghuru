import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Plus,
  Users,
} from 'lucide-react';

interface CourseManagerPanelProps {
  defaultSport?: string;
  academyId?: string | null;
  coachProfileId?: string | null;
  portalLabel?: string;
}

export const CourseManagerPanel: React.FC<CourseManagerPanelProps> = ({
  defaultSport = 'Cricket',
  academyId = null,
  coachProfileId = null,
  portalLabel = 'Academy / Coach',
}) => {
  const [authoredCourses, setAuthoredCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    title: '',
    sport: defaultSport || 'Cricket',
    level: 'Beginner',
    ageGroup: 'U-16, U-19, Open',
    durationWeeks: 6,
    sessionsCount: 18,
    scheduleSummary: 'Mon, Wed, Fri • 5:00 PM - 6:30 PM',
    feeInr: 3500,
    maxSeats: 20,
    curriculumText: 'Week 1: Fundamentals & Footwork\nWeek 2: Technique & Match Drills\nWeek 3: Pressure Simulations\nWeek 4: Assessment & Showcase',
    description: '',
  });

  const loadCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/courses/my');
      if (res.data.success) {
        setAuthoredCourses(res.data.data?.authoredCourses || []);
      }
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Unable to load training courses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const curriculum = form.curriculumText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.post('/courses', {
        title: form.title,
        sport: form.sport,
        academyId: academyId || undefined,
        coachProfileId: coachProfileId || undefined,
        level: form.level,
        ageGroup: form.ageGroup,
        durationWeeks: Number(form.durationWeeks),
        sessionsCount: Number(form.sessionsCount),
        scheduleSummary: form.scheduleSummary,
        feeInr: Number(form.feeInr),
        maxSeats: Number(form.maxSeats),
        curriculum,
        description: form.description || undefined,
        status: 'PUBLISHED',
      });
      if (res.data.success) {
        setMsg(`Published "${res.data.data.title}" to Sports Ghuru Training Courses!`);
        setForm({ ...form, title: '', description: '' });
        await loadCourses();
      }
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Failed to publish training course');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (course: any) => {
    const nextStatus = course.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    try {
      await api.patch(`/courses/${course.id}`, { status: nextStatus });
      setMsg(`Course "${course.title}" status updated to ${nextStatus}.`);
      await loadCourses();
    } catch {}
  };

  const handleMarkProgress = async (enrolId: string, pct: number) => {
    try {
      await api.patch(`/courses/enrolments/${enrolId}/progress`, { progressPct: pct });
      setMsg(pct >= 100 ? 'Athlete certified at 100% completion!' : `Updated athlete progress to ${pct}%`);
      await loadCourses();
    } catch {}
  };

  const handleMarkAttendance = async (enrolId: string) => {
    try {
      await api.post(`/courses/enrolments/${enrolId}/attendance`, { sessionsAttendedDelta: 1 });
      setMsg('Recorded +1 training session attendance.');
      await loadCourses();
    } catch {}
  };

  const handleMarkPaid = async (enrolId: string, feeInr: number) => {
    try {
      await api.post(`/courses/enrolments/${enrolId}/pay`, { amountPaidInr: feeInr });
      setMsg('Course fee payment recorded & invoice settled.');
      await loadCourses();
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-400" /> Add Structured Training Course
          </h3>
          <span className="text-xs font-bold text-slate-400">{portalLabel}</span>
        </div>

        {msg && (
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {msg}
          </div>
        )}
        {err && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold">
            {err}
          </div>
        )}

        <input
          type="text"
          required
          placeholder="Course Title * (e.g. Fast Bowling Biomechanics Bootcamp)"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full min-h-[42px] bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Sport</label>
            <select
              value={form.sport}
              onChange={(e) => setForm({ ...form, sport: e.target.value })}
              className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-white"
            >
              {SCORING_SPORTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Skill Level</label>
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-white"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Elite">Elite</option>
              <option value="High Performance">High Performance</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Weeks</label>
            <input
              type="number"
              min={1}
              max={104}
              value={form.durationWeeks}
              onChange={(e) => setForm({ ...form, durationWeeks: Number(e.target.value) })}
              className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Fee (₹)</label>
            <input
              type="number"
              min={0}
              value={form.feeInr}
              onChange={(e) => setForm({ ...form, feeInr: Number(e.target.value) })}
              className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Max Seats</label>
            <input
              type="number"
              min={1}
              max={500}
              value={form.maxSeats}
              onChange={(e) => setForm({ ...form, maxSeats: Number(e.target.value) })}
              className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-white"
            />
          </div>
        </div>

        <input
          type="text"
          placeholder="Schedule (e.g. Mon, Wed, Fri • 5 PM)"
          value={form.scheduleSummary}
          onChange={(e) => setForm({ ...form, scheduleSummary: e.target.value })}
          className="w-full min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
        />

        <textarea
          rows={3}
          placeholder="Curriculum modules (one per line)"
          value={form.curriculumText}
          onChange={(e) => setForm({ ...form, curriculumText: e.target.value })}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
        />

        <textarea
          rows={2}
          placeholder="Course outcomes & requirements..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[44px] py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl disabled:opacity-50"
        >
          {saving ? 'Publishing Course...' : 'Publish Training Course'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-blue-400" /> Published Courses &amp; Enrolments ({authoredCourses.length})
          </h3>
          <Link to="/courses" className="text-xs font-bold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1">
            Public Catalog <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {loading ? (
          <p className="text-slate-400 py-6 text-center">Loading courses...</p>
        ) : authoredCourses.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950 border border-slate-800 text-center text-slate-400">
            No training courses created yet. Publish your first structured training program on the left.
          </div>
        ) : (
          <div className="space-y-3">
            {authoredCourses.map((course) => (
              <div key={course.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-xs font-black uppercase">
                        {course.sport} • {course.level}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-black ${
                          course.status === 'PUBLISHED'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {course.status}
                      </span>
                    </div>
                    <Link to={`/courses/${course.id}`} className="font-black text-sm text-white hover:text-emerald-400">
                      {course.title}
                    </Link>
                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {course.durationWeeks}w • {course.scheduleSummary}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                        <Users className="w-3 h-3" /> {course.enrolledCount}/{course.maxSeats} Enrolled
                      </span>
                      <span>₹{course.feeInr}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(course)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs"
                  >
                    {course.status === 'PUBLISHED' ? 'Archive' : 'Publish'}
                  </button>
                </div>

                {Array.isArray(course.enrolments) && course.enrolments.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <div className="text-xs font-black uppercase text-slate-500 flex items-center gap-1">
                      <BookOpen className="w-3 h-3" /> Enrolled Athletes ({course.enrolments.length})
                    </div>
                    {course.enrolments.map((en: any) => (
                      <div key={en.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/70 rounded-xl px-3 py-2">
                        <div className="space-y-0.5">
                          <div>
                            <span className="font-bold text-white">{en.studentName}</span>
                            {en.contactPhone && <span className="text-slate-400 ml-2">{en.contactPhone}</span>}
                            <span className="ml-2 text-xs text-emerald-400 font-black">
                              {en.progressPct}% ({en.status})
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 flex flex-wrap gap-2">
                            <span>Attendance: {en.attendanceCount || 0}/{course.sessionsCount}</span>
                            <span className={en.paymentStatus === 'PAID' || en.paymentStatus === 'WAIVED' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                              Fee: {en.paymentStatus || 'PENDING'}
                            </span>
                            {en.certificateCode && (
                              <span className="text-cyan-300 font-black">Cert: {en.certificateCode}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => handleMarkAttendance(en.id)}
                            className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-xs font-black"
                          >
                            +1 Session
                          </button>
                          {en.paymentStatus !== 'PAID' && en.paymentStatus !== 'WAIVED' && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(en.id, course.feeInr)}
                              className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-black"
                            >
                              Mark Paid
                            </button>
                          )}
                          {[50, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => handleMarkProgress(en.id, pct)}
                              className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-black"
                            >
                              {pct === 100 ? 'Certify 100%' : `${pct}%`}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
