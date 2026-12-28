import { useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import { ENGINEERING_YEARS, getSemestersForYear } from '../data/subjectCatalog';
import { fetchTeacherAccounts } from '../services/teacherAdminApi';
import {
  createClassTeacherAssignment,
  deleteClassTeacherAssignment,
  fetchClassTeacherAssignments,
  updateClassTeacherAssignment,
} from '../services/classTeacherApi';
import ErrorBanner from '../components/ErrorBanner';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const DIVISIONS = ['A', 'B', 'C', 'D'];

export default function AdminClassTeacherPage() {
  const { showToast } = useToast();

  const [teachers, setTeachers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    teacher_uid: '',
    department: DEFAULT_DEPARTMENT,
    engineering_year: 'First Year',
    semester: 'Semester I',
    division: 'A',
    status: 'active',
  });
  const [editingId, setEditingId] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const availableSemesters = useMemo(
    () => getSemestersForYear(form.engineering_year),
    [form.engineering_year]
  );

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [tList, aList] = await Promise.all([
        fetchTeacherAccounts(),
        fetchClassTeacherAssignments(),
      ]);
      setTeachers(tList);
      setAssignments(aList);
      setForm((prev) => ({
        ...prev,
        teacher_uid: prev.teacher_uid || tList[0]?.uid || '',
      }));
    } catch (err) {
      setError(err?.message || 'Could not load class-teacher assignments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function handleYearChange(nextYear) {
    const sems = getSemestersForYear(nextYear);
    setForm((prev) => ({
      ...prev,
      engineering_year: nextYear,
      semester: sems[0] || prev.semester,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormErr('');
    if (!form.teacher_uid) {
      setFormErr('Please select a teacher.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateClassTeacherAssignment(editingId, form);
        showToast('Class teacher assignment updated.');
      } else {
        await createClassTeacherAssignment(form);
        showToast('Class teacher assigned successfully.');
      }
      setEditingId(null);
      setForm({
        teacher_uid: teachers[0]?.uid || '',
        department: DEFAULT_DEPARTMENT,
        engineering_year: 'First Year',
        semester: 'Semester I',
        division: 'A',
        status: 'active',
      });
      await loadAll();
    } catch (err) {
      setFormErr(err?.message || 'Could not save assignment.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(a) {
    setEditingId(a.id);
    setForm({
      teacher_uid: a.teacherUid || '',
      department: a.department || DEFAULT_DEPARTMENT,
      engineering_year: a.engineeringYear || 'First Year',
      semester: a.semester || 'Semester I',
      division: a.division || 'A',
      status: a.status || 'active',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteClassTeacherAssignment(deleteTarget.id);
      showToast('Assignment removed.');
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err?.message || 'Could not remove assignment.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter((a) =>
      [a.teacherName, a.department, a.engineeringYear, a.semester, a.division, a.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [assignments, search]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-campus-700">
          Administrator Console
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          <Users className="h-7 w-7 text-campus-800" aria-hidden="true" />
          Class Teacher Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Assign faculty members as class teachers for a specific department, year, semester, and
          division.
        </p>
      </div>

      {/* Assignment Form */}
      <section className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-campus-900">
            {editingId ? 'Edit Assignment' : 'Assign Class Teacher'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="btn-secondary text-xs"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {formErr && <ErrorBanner message={formErr} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label-text">Teacher *</label>
              <select
                value={form.teacher_uid}
                onChange={(e) => setForm({ ...form, teacher_uid: e.target.value })}
                className="input-field"
              >
                {teachers.length === 0 && <option value="">No teachers available</option>}
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.name} ({t.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Department / Branch *</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="input-field"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Engineering Year *</label>
              <select
                value={form.engineering_year}
                onChange={(e) => handleYearChange(e.target.value)}
                className="input-field"
              >
                {ENGINEERING_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Semester *</label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="input-field"
              >
                {availableSemesters.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Division *</label>
              <select
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
                className="input-field"
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>Division {d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" disabled={saving || teachers.length === 0} className="btn-primary px-6">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {editingId ? 'Save Changes' : 'Assign Class Teacher'}
            </button>
          </div>
        </form>
      </section>

      {/* Assignments List */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-campus-900">
            All Assignments ({filtered.length})
          </h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teacher, class..."
              className="input-field py-1.5 pl-8 text-xs w-56"
            />
          </div>
        </div>

        {error && <div className="p-5"><ErrorBanner message={error} onRetry={loadAll} /></div>}

        {loading ? (
          <div className="p-6"><LoadingState message="Loading assignments..." /></div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No class-teacher assignments yet"
              description="Use the form above to assign a teacher to a specific class."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Teacher</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Class</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{a.teacherName}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {normalizeDepartment(a.department)}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-campus-800">
                      {a.engineeringYear} · {a.semester} · Div {a.division}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          a.status === 'active'
                            ? 'border-tealaccent-600/20 bg-tealaccent-50 text-tealaccent-800'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(a)}
                        className="mr-1 rounded p-1.5 text-slate-500 hover:bg-campus-50 hover:text-campus-800"
                        aria-label="Edit assignment"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(a)}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        aria-label="Remove assignment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Class Teacher Assignment?"
        message={`Remove ${deleteTarget?.teacherName} from ${deleteTarget?.engineeringYear} ${deleteTarget?.semester} Division ${deleteTarget?.division}?`}
        confirmLabel="Remove"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
