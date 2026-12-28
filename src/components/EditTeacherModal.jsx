import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Loader2, Phone, Plus, Save, X } from 'lucide-react';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import {
  ENGINEERING_YEARS,
  getSemestersForYear,
  getSubjectsForSelection,
} from '../data/subjectCatalog';
import { isValidEmail } from '../utils/validation';
import { updateTeacherAccount } from '../services/teacherAdminApi';
import ErrorBanner from './ErrorBanner';
import ConfirmDialog from './ConfirmDialog';

function buildInitialForm(teacher) {
  const dept = normalizeDepartment(teacher?.department);
  const validDept = DEPARTMENTS.includes(dept) ? dept : DEFAULT_DEPARTMENT;
  const year = ENGINEERING_YEARS.includes(teacher?.engineeringYear)
    ? teacher.engineeringYear
    : 'First Year';
  const semesters = getSemestersForYear(year);
  const semester = semesters.includes(teacher?.semester) ? teacher.semester : semesters[0];

  return {
    name: teacher?.name || '',
    email: teacher?.email || '',
    department: validDept,
    engineering_year: year,
    semester,
    subjects: Array.isArray(teacher?.subjects) ? [...teacher.subjects] : [],
    designation: teacher?.designation || '',
    employee_id: teacher?.employeeId || '',
    phone: teacher?.mobileNumber || teacher?.phone || '',
    status: teacher?.status === 'Disabled' ? 'Disabled' : 'Active',
  };
}

export default function EditTeacherModal({ teacher, allTeachers = [], onClose, onSaved }) {
  const [form, setForm] = useState(() => buildInitialForm(teacher));
  const [showOtherSubject, setShowOtherSubject] = useState(false);
  const [customSubject, setCustomSubject] = useState('');
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildInitialForm(teacher));
    setError('');
    setShowOtherSubject(false);
    setCustomSubject('');
  }, [teacher]);

  const availableSemesters = useMemo(
    () => getSemestersForYear(form.engineering_year),
    [form.engineering_year]
  );

  const availableSubjects = useMemo(
    () => getSubjectsForSelection(form.department, form.engineering_year, form.semester),
    [form.department, form.engineering_year, form.semester]
  );

  if (!teacher) return null;

  function handleDepartmentChange(nextDept) {
    setForm((prev) => ({ ...prev, department: nextDept }));
    setError('');
  }

  function handleYearChange(nextYear) {
    const nextSemesters = getSemestersForYear(nextYear);
    setForm((prev) => ({
      ...prev,
      engineering_year: nextYear,
      semester: nextSemesters.includes(prev.semester) ? prev.semester : nextSemesters[0],
    }));
    setError('');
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
    setError('');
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
    setError('');
  }

  function removeSubject(subject) {
    setForm((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s !== subject),
    }));
  }

  function handleValidate(e) {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Full name is required.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!form.designation.trim()) {
      setError('Designation is required.');
      return;
    }
    if (!form.employee_id.trim()) {
      setError('Employee ID is required.');
      return;
    }
    if (form.phone.trim() && !/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (form.subjects.length === 0) {
      setError('Please select or add at least one subject.');
      return;
    }
    const normalizedEmail = form.email.trim().toLowerCase();
    const duplicate = allTeachers.some(
      (t) => t.uid !== teacher.uid && (t.email || '').toLowerCase() === normalizedEmail
    );
    if (duplicate) {
      setError('Another account already uses this email address.');
      return;
    }

    setConfirmOpen(true);
  }

  async function handleConfirmSave() {
    setSaving(true);
    setError('');
    try {
      const updated = await updateTeacherAccount(teacher.uid, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        department: form.department,
        engineering_year: form.engineering_year,
        semester: form.semester,
        subjects: form.subjects,
        designation: form.designation.trim(),
        employee_id: form.employee_id.trim(),
        phone: form.phone.trim(),
        mobile_number: form.phone.trim(),
        status: form.status,
      });
      setConfirmOpen(false);
      onSaved(updated);
    } catch (err) {
      setConfirmOpen(false);
      setError(err?.message || 'Could not update teacher information. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-teacher-title"
    >
      <div className="my-6 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-campus-50/70 px-6 py-4">
          <div>
            <h2 id="edit-teacher-title" className="font-display text-lg font-bold text-campus-900">
              Edit Teacher Information
            </h2>
            <p className="text-xs text-slate-500">
              Update faculty profile details and assigned subjects.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close edit dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleValidate} className="max-h-[75vh] overflow-y-auto p-6 space-y-5" noValidate>
          {error && (
            <div role="alert">
              <ErrorBanner message={error} />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="et-name" className="label-text">
                Full Name *
              </label>
              <input
                id="et-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="et-email" className="label-text">
                Email Address *
              </label>
              <input
                id="et-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="et-designation" className="label-text">
                Designation *
              </label>
              <input
                id="et-designation"
                type="text"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="et-empid" className="label-text">
                Employee ID *
              </label>
              <input
                id="et-empid"
                type="text"
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="et-status" className="label-text">
                Account Status
              </label>
              <select
                id="et-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                <option value="Active">Active</option>
                <option value="Disabled">Disabled</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="et-phone" className="label-text">
                Mobile Number
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="et-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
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

            <div>
              <label htmlFor="et-dept" className="label-text">
                Department / Branch *
              </label>
              <select
                id="et-dept"
                value={form.department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="input-field"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="et-year" className="label-text">
                Engineering Year *
              </label>
              <select
                id="et-year"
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
              <label htmlFor="et-sem" className="label-text">
                Semester *
              </label>
              <select
                id="et-sem"
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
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

          {/* Subjects */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="label-text mb-0 flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-tealaccent-700" aria-hidden="true" />
              Assigned Subjects * ({form.subjects.length} selected)
            </p>

            <div className="flex flex-wrap gap-2">
              {availableSubjects.map((subject) => {
                const selected = form.subjects.includes(subject);
                return (
                  <button
                    key={subject}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSubject(subject)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-campus-800 bg-campus-800 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-campus-400 hover:bg-campus-50'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3 shrink-0" />}
                    {subject}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowOtherSubject((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-tealaccent-600 hover:text-tealaccent-800"
              >
                <Plus className="h-3 w-3" />
                Other Subject
              </button>
            </div>

            {showOtherSubject && (
              <div className="flex gap-2">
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
                  placeholder="Enter custom subject..."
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

            {form.subjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
                {form.subjects.map((subject) => (
                  <span
                    key={subject}
                    className="inline-flex items-center gap-1 rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-2.5 py-0.5 text-xs font-medium text-tealaccent-800"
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

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Save Teacher Changes?"
        message={`Save updated profile details and ${form.subjects.length} assigned subject(s) for ${form.name.trim()}?`}
        confirmLabel="Save Changes"
        variant="warning"
        busy={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => !saving && setConfirmOpen(false)}
      />
    </div>
  );
}
