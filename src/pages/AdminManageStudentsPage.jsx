import { useEffect, useMemo, useState } from 'react';
import { Pencil, Search, Users } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import { ALL_SEMESTERS, ENGINEERING_YEARS } from '../data/subjectCatalog';
import { fetchAllStudents } from '../services/studentApi';
import EditStudentModal from '../components/EditStudentModal';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

const PAGE_SIZE = 10;

export default function AdminManageStudentsPage() {
  const { showToast } = useToast();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [semFilter, setSemFilter] = useState('All');
  const [divFilter, setDivFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setStudents(await fetchAllStudents());
    } catch (err) {
      setError(err?.message || 'Unable to load student profiles.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter !== 'All' && normalizeDepartment(s.department) !== deptFilter) return false;
      if (yearFilter !== 'All' && s.engineeringYear !== yearFilter) return false;
      if (semFilter !== 'All' && s.semester !== semFilter) return false;
      if (divFilter !== 'All' && (s.division || '') !== divFilter) return false;
      if (!q) return true;
      return [s.name, s.email, s.rollNumber, s.department]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [students, search, deptFilter, yearFilter, semFilter, divFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-campus-700">
          Administrator Console
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          <Users className="h-7 w-7 text-campus-800" aria-hidden="true" />
          Manage Students
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search, filter, and update student profile information across all departments.
        </p>
      </div>

      <section className="card p-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Name, email, roll number..."
              className="input-field py-1.5 pl-8 text-xs"
            />
          </div>
        </div>
        <select
          value={deptFilter}
          onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
          className="input-field py-1.5 text-xs w-56"
        >
          <option value="All">All Departments</option>
          {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => { setYearFilter(e.target.value); setPage(1); }}
          className="input-field py-1.5 text-xs w-36"
        >
          <option value="All">All Years</option>
          {ENGINEERING_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={semFilter}
          onChange={(e) => { setSemFilter(e.target.value); setPage(1); }}
          className="input-field py-1.5 text-xs w-36"
        >
          <option value="All">All Semesters</option>
          {ALL_SEMESTERS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={divFilter}
          onChange={(e) => { setDivFilter(e.target.value); setPage(1); }}
          className="input-field py-1.5 text-xs w-28"
        >
          <option value="All">All Divs</option>
          {['A', 'B', 'C', 'D'].map((d) => <option key={d} value={d}>Div {d}</option>)}
        </select>
      </section>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <section className="card overflow-hidden">
        {loading ? (
          <div className="p-6"><LoadingState message="Loading students..." /></div>
        ) : visible.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No students found"
              description="Try adjusting your search or filter selections."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Year / Sem / Div</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {visible.map((s) => (
                  <tr key={s.uid}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-campus-900">
                      {s.rollNumber || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {normalizeDepartment(s.department) || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {[s.engineeringYear, s.semester, s.division ? `Div ${s.division}` : 'Div: Not assigned']
                        .filter(Boolean)
                        .join(' · ')}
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

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {safePage} of {totalPages} ({filtered.length} students)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary py-1 px-2.5 text-xs disabled:opacity-50"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary py-1 px-2.5 text-xs disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <EditStudentModal
          student={editing}
          mode="admin"
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            showToast('Student profile updated.');
            await load();
          }}
        />
      )}
    </div>
  );
}
