import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Pencil, Search, Users } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { normalizeDepartment } from '../utils/departments';
import { fetchTeacherStudents } from '../services/studentApi';
import EditStudentModal from '../components/EditStudentModal';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function TeacherStudentInfoPage() {
  const { showToast } = useToast();

  const [data, setData] = useState({ assignments: [], students: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setData(await fetchTeacherStudents());
    } catch (err) {
      setError(err?.message || 'Unable to load assigned-class students.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter((s) =>
      [s.name, s.email, s.rollNumber, s.phone]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [data.students, search]);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          <Users className="h-7 w-7 text-campus-800" aria-hidden="true" />
          Student Information
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          View and update contact or guardian details for students in your assigned class only.
        </p>
      </div>

      {data.assignments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.assignments.map((a, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 rounded-full border border-campus-200 bg-campus-50 px-3 py-1 text-xs font-semibold text-campus-900"
            >
              <GraduationCap className="h-3.5 w-3.5 text-tealaccent-700" />
              {normalizeDepartment(a.department)} · {a.engineeringYear} · {a.semester} · Div{' '}
              {a.division}
            </span>
          ))}
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={load} />}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-campus-900">
            Class Students ({filtered.length})
          </h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no..."
              className="input-field py-1.5 pl-8 text-xs w-52"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6"><LoadingState message="Loading class students..." /></div>
        ) : data.assignments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No active class assigned"
              description="Ask your administrator to assign you as a class teacher to view and edit student details."
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching students"
              description="Only students matching your assigned department, year, semester, and division appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((s) => (
                  <tr key={s.uid}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-campus-900">
                      {s.rollNumber || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{s.phone || '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {s.parentName || '—'}
                      {s.parentPhone ? ` (${s.parentPhone})` : ''}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setEditing(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-campus-800 hover:bg-campus-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <EditStudentModal
          student={editing}
          mode="teacher"
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            showToast('Student information updated.');
            await load();
          }}
        />
      )}
    </div>
  );
}
