import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import {
  ENGINEERING_YEARS,
  getSemestersForYear,
  getSubjectsForSelection,
} from '../data/subjectCatalog';
import { isValidEmail } from '../utils/validation';
import {
  createTeacherAccount,
  fetchTeacherAccounts,
} from '../services/teacherAdminApi';
import ErrorBanner from '../components/ErrorBanner';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import EditTeacherModal from '../components/EditTeacherModal';

const EMPTY_FORM = {
  name: '',
  email: '',
  temporary_password: '',
  department: DEFAULT_DEPARTMENT,
  engineering_year: 'First Year',
  semester: 'Semester I',
  subjects: [],
  designation: 'Assistant Professor',
  employee_id: '',
  phone: '',
};

function validatePasswordStrength(password) {
  if (!password || password.length < 8) {
    return 'Temporary password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Temporary password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Temporary password must include at least one lowercase letter.';
  }
  if (!/\d/.test(password)) {
    return 'Temporary password must include at least one number.';
  }
  return '';
}

export default function AdminCreateTeacherPage() {
  const { showToast } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [showOtherSubject, setShowOtherSubject] = useState(false);
  const [customSubject, setCustomSubject] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [teachers, setTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [listError, setListError] = useState('');
  const [editingTeacher, setEditingTeacher] = useState(null);

  const availableSemesters = useMemo(
    () => getSemestersForYear(form.engineering_year),
    [form.engineering_year]
  );

  const availableSubjects = useMemo(
    () => getSubjectsForSelection(form.department, form.engineering_year, form.semester),
    [form.department, form.engineering_year, form.semester]
  );

  async function loadTeachers() {
    setLoadingTeachers(true);
    setListError('');
    try {
      const list = await fetchTeacherAccounts();
      setTeachers(list);
    } catch {
      setListError('Unable to load teacher accounts right now.');
    } finally {
      setLoadingTeachers(false);
    }
  }

  useEffect(() => {
    loadTeachers();
  }, []);

  function handleDepartmentChange(nextDept) {
    setForm((prev) => ({
      ...prev,
      department: nextDept,
      subjects: [],
    }));
    setFormError('');
  }

  function handleYearChange(nextYear) {
    const nextSemesters = getSemestersForYear(nextYear);
    setForm((prev) => ({
      ...prev,
      engineering_year: nextYear,
      semester: nextSemesters[0] || prev.semester,
      subjects: [],
    }));
    setFormError('');
  }

  function handleSemesterChange(nextSemester) {
    setForm((prev) => ({
      ...prev,
      semester: nextSemester,
      subjects: [],
    }));
    setFormError('');
  }

  function toggleSubject(subject) {
    setForm((prev) => {
      const exists = prev.subjects.includes(subject);
      return {
        ...prev,
        subjects: exists
          ? prev.subjects.filter((s) => s !== subject)
          : [...prev.subjects, subject],
      };
    });
    setFormError('');
  }

  function addCustomSubject() {
    const trimmed = customSubject.trim();
    if (!trimmed) return;
    setForm((prev) => {
      if (prev.subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return { ...prev, subjects: [...prev.subjects, trimmed] };
    });
    setCustomSubject('');
    setFormError('');
  }

  function removeSubject(subject) {
    setForm((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s !== subject),
    }));
  }

  function handleValidateAndConfirm(e) {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (form.name.trim().length < 2) {
      setFormError('Teacher full name is required.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    const pwErr = validatePasswordStrength(form.temporary_password);
    if (pwErr) {
      setFormError(pwErr);
      return;
    }
    if (!form.designation.trim()) {
      setFormError('Designation is required.');
      return;
    }
    if (!form.employee_id.trim()) {
      setFormError('Employee ID is required.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (form.subjects.length === 0) {
      setFormError('Please select or add at least one subject.');
      return;
    }
    if (teachers.some((t) => t.email.toLowerCase() === form.email.trim().toLowerCase())) {
      setFormError('An account with this email address already exists.');
      return;
    }

    setConfirmOpen(true);
  }

  async function handleCreateConfirmed() {
    setSubmitting(true);
    setFormError('');
    setSuccessMsg('');

    try {
      const created = await createTeacherAccount({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        temporary_password: form.temporary_password,
        department: form.department,
        engineering_year: form.engineering_year,
        semester: form.semester,
        subjects: form.subjects,
        designation: form.designation.trim(),
        employee_id: form.employee_id.trim(),
        phone: form.phone.trim(),
        mobile_number: form.phone.trim(),
      });

      setConfirmOpen(false);
      setSuccessMsg(
        `Teacher account created for ${created.name} (${created.email}). Share the temporary password securely so they can sign in and update it.`
      );
      showToast('Teacher account created successfully.');
      setForm(EMPTY_FORM);
      setShowOtherSubject(false);
      setCustomSubject('');
      setShowPassword(false);
      setTeachers((prev) => [created, ...prev]);
    } catch (err) {
      setConfirmOpen(false);
      setFormError(err?.message || 'Could not create the teacher account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-campus-700">
          Administrator Console
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
          <UserPlus className="h-7 w-7 text-campus-800" aria-hidden="true" />
          Create Teacher Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Provision faculty accounts and assign their department, engineering year, semester, and
          subjects.
        </p>
      </div>

      {/* Create Form Card */}
      <section className="card p-6 sm:p-8 space-y-5">
        <h2 className="font-display text-lg font-bold text-campus-900">Faculty Details</h2>

        {formError && (
          <div role="alert">
            <ErrorBanner message={formError} />
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleValidateAndConfirm} className="space-y-5" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="t-name" className="label-text">
                Teacher Full Name *
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Prof. Meera Deshmukh"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="t-email" className="label-text">
                Teacher Email Address *
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="faculty@campus.edu"
                  className="input-field pl-9"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="t-password" className="label-text">
                Temporary Password *
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={form.temporary_password}
                  onChange={(e) => setForm({ ...form, temporary_password: e.target.value })}
                  placeholder="Min 8 chars, upper, lower & number"
                  className="input-field pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                At least 8 characters with uppercase, lowercase, and a number.
              </p>
            </div>

            <div>
              <label htmlFor="t-phone" className="label-text">
                Mobile Number *
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={form.phone}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setForm({ ...form, phone: digitsOnly });
                  }}
                  placeholder="Enter your 10-digit mobile number"
                  className="input-field pl-9"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="t-designation" className="label-text">
                Designation *
              </label>
              <div className="relative">
                <Briefcase
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-designation"
                  type="text"
                  required
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g. Assistant Professor"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="t-empid" className="label-text">
                Employee ID *
              </label>
              <div className="relative">
                <IdCard
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="t-empid"
                  type="text"
                  required
                  value={form.employee_id}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                  placeholder="e.g. FAC-204"
                  className="input-field pl-9"
                />
              </div>
            </div>
          </div>

          {/* Dependent Academic Assignment: Department → Year → Semester → Subjects */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-campus-800">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Academic Assignment
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="t-dept" className="label-text">
                  Department / Branch *
                </label>
                <div className="relative">
                  <Building2
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <select
                    id="t-dept"
                    required
                    value={form.department}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="input-field pl-9"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="t-year" className="label-text">
                  Engineering Year *
                </label>
                <select
                  id="t-year"
                  required
                  value={form.engineering_year}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className="input-field"
                >
                  {ENGINEERING_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="t-semester" className="label-text">
                  Semester *
                </label>
                <select
                  id="t-semester"
                  required
                  value={form.semester}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  className="input-field"
                >
                  {availableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subject Multi-Select */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label-text mb-0 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-tealaccent-700" aria-hidden="true" />
                  Subjects * ({form.subjects.length} selected)
                </p>
                <span className="text-[11px] text-slate-500">
                  Select one or more subjects for {form.engineering_year} · {form.semester}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {availableSubjects.map((subject) => {
                  const selected = form.subjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleSubject(subject)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tealaccent-600 focus-visible:ring-offset-1 ${
                        selected
                          ? 'border-campus-800 bg-campus-800 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-campus-400 hover:bg-campus-50'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                      {subject}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowOtherSubject((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    showOtherSubject
                      ? 'border-tealaccent-700 bg-tealaccent-50 text-tealaccent-800'
                      : 'border-dashed border-slate-300 bg-white text-slate-600 hover:border-tealaccent-600 hover:text-tealaccent-800'
                  }`}
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Other Subject
                </button>
              </div>

              {showOtherSubject && (
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomSubject();
                      }
                    }}
                    placeholder="Enter custom subject name..."
                    className="input-field py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomSubject}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    Add
                  </button>
                </div>
              )}

              {/* Selected removable chips */}
              {form.subjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-3">
                  {form.subjects.map((subject) => (
                    <span
                      key={subject}
                      className="inline-flex items-center gap-1.5 rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-2.5 py-1 text-xs font-medium text-tealaccent-800"
                    >
                      {subject}
                      <button
                        type="button"
                        onClick={() => removeSubject(subject)}
                        className="rounded-full p-0.5 hover:bg-tealaccent-100"
                        aria-label={`Remove ${subject}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" disabled={submitting} className="btn-primary px-6">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Create Teacher Account
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Teacher Account List */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-campus-800" />
            <h2 className="text-base font-semibold text-campus-900">
              Teacher Accounts ({teachers.length})
            </h2>
          </div>
        </div>

        {loadingTeachers ? (
          <div className="p-6">
            <LoadingState message="Loading teacher accounts..." />
          </div>
        ) : listError ? (
          <div className="p-5">
            <ErrorBanner message={listError} onRetry={loadTeachers} />
          </div>
        ) : teachers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No teacher accounts yet"
              description="Use the form above to create your first faculty account."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Department &amp; Year</th>
                  <th className="px-5 py-3">Subjects</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {teachers.map((t) => (
                  <tr key={t.uid || t.email}>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      <p>{t.name}</p>
                      <p className="text-[11px] font-normal text-slate-500">
                        {t.designation || 'Faculty'}
                        {t.employeeId ? ` · ${t.employeeId}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{t.email}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {normalizeDepartment(t.department) || '—'}
                      </p>
                      {(t.engineeringYear || t.semester) && (
                        <p className="text-[11px] text-slate-500">
                          {[t.engineeringYear, t.semester].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {Array.isArray(t.subjects) && t.subjects.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {t.subjects.map((subj) => (
                            <span
                              key={subj}
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              {subj}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          t.status === 'Disabled'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-tealaccent-600/20 bg-tealaccent-50 text-tealaccent-800'
                        }`}
                      >
                        {t.status || 'Active'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setEditingTeacher(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-campus-800 hover:bg-campus-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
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

      <ConfirmDialog
        open={confirmOpen}
        title="Create Teacher Account?"
        message={`Create a faculty account for ${form.name.trim()} (${form.email.trim()}) in ${form.department} (${form.engineering_year}, ${form.semester}) with ${form.subjects.length} assigned subject(s)?`}
        confirmLabel="Create Account"
        variant="warning"
        busy={submitting}
        onConfirm={handleCreateConfirmed}
        onCancel={() => !submitting && setConfirmOpen(false)}
      />

      {editingTeacher && (
        <EditTeacherModal
          teacher={editingTeacher}
          allTeachers={teachers}
          onClose={() => setEditingTeacher(null)}
          onSaved={async (updated) => {
            setEditingTeacher(null);
            setSuccessMsg(`Updated teacher information for ${updated.name}.`);
            showToast('Teacher information updated.');
            await loadTeachers();
          }}
        />
      )}
    </div>
  );
}
