import { useEffect, useMemo, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import { ENGINEERING_YEARS, getSemestersForYear } from '../data/subjectCatalog';
import { isValidEmail } from '../utils/validation';
import {
  adminUpdateStudentProfile,
  teacherUpdateStudentProfile,
} from '../services/studentApi';
import ErrorBanner from './ErrorBanner';
import ConfirmDialog from './ConfirmDialog';

const DIVISIONS = ['A', 'B', 'C', 'D'];

function initForm(student) {
  const normDept = normalizeDepartment(student?.department);
  const year = ENGINEERING_YEARS.includes(student?.engineeringYear)
    ? student.engineeringYear
    : 'First Year';
  const sems = getSemestersForYear(year);
  return {
    name: student?.name || '',
    email: student?.email || '',
    rollNumber: student?.rollNumber || '',
    department: DEPARTMENTS.includes(normDept) ? normDept : DEFAULT_DEPARTMENT,
    engineeringYear: year,
    semester: sems.includes(student?.semester) ? student.semester : sems[0],
    division: DIVISIONS.includes(student?.division) ? student.division : '',
    phone: student?.phone || '',
    address: student?.address || '',
    parentName: student?.parentName || '',
    parentPhone: student?.parentPhone || '',
  };
}

export default function EditStudentModal({ student, mode = 'admin', onClose, onSaved }) {
  const isAdmin = mode === 'admin';
  const [form, setForm] = useState(() => initForm(student));
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(initForm(student));
    setError('');
  }, [student]);

  const availableSemesters = useMemo(
    () => getSemestersForYear(form.engineeringYear),
    [form.engineeringYear]
  );

  if (!student) return null;

  function handleYearChange(nextYear) {
    const sems = getSemestersForYear(nextYear);
    setForm((prev) => ({
      ...prev,
      engineeringYear: nextYear,
      semester: sems.includes(prev.semester) ? prev.semester : sems[0],
    }));
  }

  function handleValidate(e) {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Full name is required.');
      return;
    }
    if (isAdmin) {
      if (!isValidEmail(form.email)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!form.rollNumber.trim()) {
        setError('Roll number is required.');
        return;
      }
    }
    setConfirmOpen(true);
  }

  async function handleConfirmSave() {
    setSaving(true);
    setError('');
    try {
      const updated = isAdmin
        ? await adminUpdateStudentProfile(student.uid, {
            ...form,
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            rollNumber: form.rollNumber.trim().toUpperCase(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            parentName: form.parentName.trim(),
            parentPhone: form.parentPhone.trim(),
          })
        : await teacherUpdateStudentProfile(student.uid, {
            name: form.name.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            parentName: form.parentName.trim(),
            parentPhone: form.parentPhone.trim(),
          });
      setConfirmOpen(false);
      onSaved(updated);
    } catch (err) {
      setConfirmOpen(false);
      setError(err?.message || 'Could not save student changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-student-title"
    >
      <div className="my-6 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-campus-50/70 px-6 py-4">
          <div>
            <h2 id="edit-student-title" className="font-display text-lg font-bold text-campus-900">
              Edit Student Information
            </h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Update student profile and academic assignment.'
                : 'You can edit contact and guardian details for students in your assigned class.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleValidate} className="max-h-[75vh] overflow-y-auto p-6 space-y-4" noValidate>
          {error && <ErrorBanner message={error} />}

          {/* Read-only identity strip for teachers */}
          {!isAdmin && (
            <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Email:</span>{' '}
                <span className="text-slate-800">{student.email}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Roll Number:</span>{' '}
                <span className="font-mono text-slate-800">{student.rollNumber || '—'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Department:</span>{' '}
                <span className="text-slate-800">{normalizeDepartment(student.department) || '—'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Class:</span>{' '}
                <span className="text-slate-800">
                  {[student.engineeringYear, student.semester, student.division ? `Div ${student.division}` : '']
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
                required
              />
            </div>
            {isAdmin && (
              <div>
                <label className="label-text">Email Address *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
            )}
            <div>
              <label className="label-text">Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Student phone number"
                className="input-field"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="label-text">Roll Number / Student ID *</label>
                <input
                  type="text"
                  value={form.rollNumber}
                  onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
            )}
          </div>

          {isAdmin && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Department / Branch</label>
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
                <label className="label-text">Engineering Year</label>
                <select
                  value={form.engineeringYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className="input-field"
                >
                  {ENGINEERING_YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Semester</label>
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
                <label className="label-text">Division</label>
                <select
                  value={form.division}
                  onChange={(e) => setForm({ ...form, division: e.target.value })}
                  className="input-field"
                >
                  <option value="">Not assigned</option>
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>Division {d}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="label-text">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Residential address"
              className="input-field resize-y"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Parent / Guardian Name</label>
              <input
                type="text"
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                placeholder="Parent or guardian name"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Parent / Guardian Phone</label>
              <input
                type="tel"
                value={form.parentPhone}
                onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                placeholder="Guardian contact number"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Save Student Changes?"
        message={`Save updated profile details for ${form.name.trim()}?`}
        confirmLabel="Save Changes"
        variant="warning"
        busy={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => !saving && setConfirmOpen(false)}
      />
    </div>
  );
}
