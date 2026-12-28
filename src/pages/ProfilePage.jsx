import { useState } from 'react';
import { Briefcase, Building2, IdCard, Mail, Phone, RotateCcw, Save, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ErrorBanner from '../components/ErrorBanner';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getInitialForm(user, isAdmin) {
  return {
    name: user?.name || '',
    department:
      normalizeDepartment(user?.department) || (isAdmin ? 'Administration' : DEFAULT_DEPARTMENT),
    division: user?.division || '',
    year: user?.year || (isAdmin ? 'Campus Administrator' : ''),
    rollNumber: user?.rollNumber || '',
    mobileNumber: user?.mobileNumber || '',
  };
}

export default function ProfilePage() {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useToast();

  const isAdmin = user?.role === 'admin';
  const [form, setForm] = useState(() => getInitialForm(user, isAdmin));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const initialValues = getInitialForm(user, isAdmin);
  const isDirty =
    form.name !== initialValues.name ||
    form.department !== initialValues.department ||
    form.division !== initialValues.division ||
    form.year !== initialValues.year ||
    form.rollNumber !== initialValues.rollNumber ||
    form.mobileNumber !== initialValues.mobileNumber;

  function handleReset() {
    setForm(getInitialForm(user, isAdmin));
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Full name cannot be empty.');
      return;
    }
    if (form.mobileNumber && !/^[6-9]\d{9}$/.test(form.mobileNumber)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile(form);
      showToast('Profile settings updated.');
    } catch (err) {
      setError(err?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  const displayName = form.name.trim() || user?.name || (isAdmin ? 'Administrator' : 'Student');
  const initials = getInitials(displayName, user?.email);
  const departmentOptions = isAdmin ? ['Administration', ...DEPARTMENTS] : DEPARTMENTS;
  const hasCustomDepartment = form.department && !departmentOptions.includes(form.department);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
          {isAdmin ? 'Admin Profile' : 'Profile & Settings'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isAdmin
            ? 'Manage your campus administrator profile'
            : 'Manage your campus profile details used for event registrations and reports.'}
        </p>
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {/* Profile Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-campus-800 font-display text-lg font-bold text-white shadow-sm ring-2 ring-white"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-campus-900">
                {displayName}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-600">
                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{user?.email}</span>
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-3 py-1 text-xs font-semibold text-tealaccent-800">
            <ShieldCheck className="h-3.5 w-3.5 text-tealaccent-700" aria-hidden="true" />
            {isAdmin ? 'Administrator' : 'Student'}
          </span>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
          {error && (
            <div className="mb-5" role="alert">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="profile-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={isAdmin ? 'e.g. Dr. Ananya Verma' : 'e.g. Rohan Sharma'}
                  className="input-field pl-9"
                  required
                />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-dept"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Department
                </label>
                <div className="relative">
                  <Building2
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <select
                    id="profile-dept"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="input-field pl-9"
                  >
                    {hasCustomDepartment && (
                      <option value={form.department}>{form.department}</option>
                    )}
                    {departmentOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-year"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {isAdmin ? 'Designation' : 'Academic Year'}
                </label>
                <div className="relative">
                  <Briefcase
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-year"
                    type="text"
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    placeholder={isAdmin ? 'Campus Administrator' : 'e.g. 3rd Year (Sem V)'}
                    className="input-field pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-roll"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {isAdmin ? 'Employee ID' : 'Roll Number / Student ID'}
                </label>
                <div className="relative">
                  <IdCard
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-roll"
                    type="text"
                    value={form.rollNumber}
                    onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                    placeholder={isAdmin ? 'e.g. ADM-104' : 'e.g. CSE24-112'}
                    className="input-field pl-9"
                  />
                </div>
              </div>

              {!isAdmin && (
                <div>
                  <label
                    htmlFor="profile-division"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Division
                  </label>
                  <select
                    id="profile-division"
                    value={form.division}
                    onChange={(e) => setForm({ ...form, division: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Not assigned</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-mobile"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Mobile Number
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="profile-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={form.mobileNumber}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setForm({ ...form, mobileNumber: digitsOnly });
                  }}
                  placeholder="Enter your 10-digit mobile number"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={handleReset}
                disabled={saving || !isDirty}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
