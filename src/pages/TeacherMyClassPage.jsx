import { useEffect, useState } from 'react';
import { BookOpen, CalendarCheck, GraduationCap, Users } from 'lucide-react';
import { fetchMyAssignedClass } from '../services/classTeacherApi';
import { normalizeDepartment } from '../utils/departments';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function TeacherMyClassPage() {
  const [data, setData] = useState({ assignments: [], students: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setData(await fetchMyAssignedClass());
    } catch (err) {
      setError(err?.message || 'Unable to load your assigned class.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Faculty Portal
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          <GraduationCap className="h-7 w-7 text-campus-800" aria-hidden="true" />
          My Assigned Class
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          View students, leave requests, and marks for your assigned class.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading your assigned class..." />
      ) : data.assignments.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No active class assigned"
          description="Ask your campus administrator to assign you as a class teacher."
        />
      ) : (
        <>
          {/* Assigned Class Labels */}
          <div className="flex flex-wrap gap-2">
            {data.assignments.map((a) => (
              <span
                key={a.id}
                className="inline-flex items-center gap-2 rounded-full border border-campus-200 bg-campus-50 px-3.5 py-1.5 text-xs font-semibold text-campus-900"
              >
                <GraduationCap className="h-4 w-4 text-tealaccent-700" />
                {normalizeDepartment(a.department)} · {a.engineeringYear} · {a.semester} · Division{' '}
                {a.division}
              </span>
            ))}
          </div>

          {data.students.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No students matched your class yet"
              description="Only students whose department, year, semester, and division match your active assignment appear here."
            />
          ) : (
            <div className="space-y-4">
              {data.students.map((s) => (
                <article key={s.uid} className="card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {s.name}{' '}
                        <span className="ml-1 font-mono text-xs font-medium text-slate-500">
                          ({s.rollNumber || 'No Roll No'})
                        </span>
                      </h2>
                      <p className="text-xs text-slate-600">{s.email}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {normalizeDepartment(s.department)} · {s.engineeringYear} · {s.semester} ·
                        Division {s.division || 'Not assigned'}
                      </p>
                    </div>
                    <span className="rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-2.5 py-0.5 text-xs font-semibold text-tealaccent-800">
                      Div {s.division}
                    </span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {/* Leave Summary */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-campus-900 mb-2">
                        <CalendarCheck className="h-3.5 w-3.5 text-campus-700" />
                        Leave Applications ({s.leaves?.length || 0})
                      </p>
                      {!s.leaves?.length ? (
                        <p className="text-xs text-slate-500">No leave applications.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs">
                          {s.leaves.slice(0, 3).map((l) => (
                            <li key={l.id} className="flex items-center justify-between gap-2">
                              <span className="truncate text-slate-700">
                                {l.startDate} – {l.endDate} ({l.reason})
                              </span>
                              <StatusBadge value={l.status || 'Pending'} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Marks Summary */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-campus-900 mb-2">
                        <BookOpen className="h-3.5 w-3.5 text-tealaccent-700" />
                        Marks ({s.marks?.length || 0})
                      </p>
                      {!s.marks?.length ? (
                        <p className="text-xs text-slate-500">No marks recorded yet.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs">
                          {s.marks.map((m) => (
                            <li key={m.id} className="flex items-center justify-between gap-2">
                              <span className="truncate text-slate-700">{m.subject}</span>
                              <span className="font-mono text-slate-800 shrink-0">
                                Mid: {m.midSemMarks}/{m.midSemMax} · CT: {m.classTestMarks}/20
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
