import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  GraduationCap,
  History,
  Loader2,
  RotateCcw,
  Search,
  ShieldBan,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import { formatDate, formatDateTime } from '../utils/format';
import {
  getEffectiveSuspensionStatus,
  getSuspensionBadgeInfo,
} from '../utils/suspension';
import {
  extendUserSuspension,
  fetchManagedUsers,
  liftUserSuspension,
  suspendUserAccount,
} from '../services/suspensionApi';
import ErrorBanner from '../components/ErrorBanner';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function AdminSuspensionPage() {
  const { showToast } = useToast();

  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [activeTab, setActiveTab] = useState('student'); // 'student' | 'teacher'
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendForm, setSuspendForm] = useState({
    reason: '',
    start_date: TODAY(),
    end_date: TODAY(),
    admin_remark: '',
  });
  const [suspendError, setSuspendError] = useState('');
  const [confirmSuspendOpen, setConfirmSuspendOpen] = useState(false);

  const [extendTarget, setExtendTarget] = useState(null);
  const [extendForm, setExtendForm] = useState({ end_date: '', admin_remark: '' });
  const [extendError, setExtendError] = useState('');

  const [liftTarget, setLiftTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const [sList, tList] = await Promise.all([
        fetchManagedUsers('student'),
        fetchManagedUsers('teacher'),
      ]);
      // Strictly enforce role separation from Firestore profile even if backend query param is cached
      setStudents(sList.filter((u) => u.role === 'student'));
      setTeachers(tList.filter((u) => u.role === 'teacher'));
    } catch (err) {
      setError(err?.message || 'Unable to load student and teacher accounts.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function replaceUser(updated) {
    if (updated.role === 'teacher') {
      setTeachers((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
    } else {
      setStudents((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
    }
  }

  const studentUsers = useMemo(
    () => students.filter((u) => u.role === 'student'),
    [students]
  );
  const teacherUsers = useMemo(
    () => teachers.filter((u) => u.role === 'teacher'),
    [teachers]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentUsers.filter((u) => {
      if (deptFilter !== 'All' && normalizeDepartment(u.department) !== deptFilter) return false;
      const eff = getEffectiveSuspensionStatus(u);
      if (statusFilter !== 'all' && eff !== statusFilter) return false;
      if (!q) return true;
      return [u.name, u.email, u.rollNumber, u.department]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q));
    });
  }, [studentUsers, deptFilter, statusFilter, search]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teacherUsers.filter((u) => {
      if (deptFilter !== 'All' && normalizeDepartment(u.department) !== deptFilter) return false;
      const eff = getEffectiveSuspensionStatus(u);
      if (statusFilter !== 'all' && eff !== statusFilter) return false;
      if (!q) return true;
      return [u.name, u.email, u.employeeId, u.department, u.designation]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q));
    });
  }, [teacherUsers, deptFilter, statusFilter, search]);

  const filtered = activeTab === 'teacher' ? filteredTeachers : filteredStudents;

  const counts = useMemo(
    () => ({
      totalStudents: studentUsers.length,
      suspendedStudents: studentUsers.filter((u) => getEffectiveSuspensionStatus(u) === 'suspended').length,
      totalTeachers: teacherUsers.length,
      suspendedTeachers: teacherUsers.filter((u) => getEffectiveSuspensionStatus(u) === 'suspended').length,
    }),
    [studentUsers, teacherUsers]
  );

  function openSuspendModal(u) {
    setSuspendTarget(u);
    setSuspendForm({ reason: '', start_date: TODAY(), end_date: TODAY(), admin_remark: '' });
    setSuspendError('');
  }

  function validateSuspend(e) {
    e.preventDefault();
    setSuspendError('');
    if (suspendForm.reason.trim().length < 3) {
      setSuspendError('Please enter a clear suspension reason.');
      return;
    }
    if (!suspendForm.start_date || !suspendForm.end_date) {
      setSuspendError('Both start and end dates are required.');
      return;
    }
    if (suspendForm.end_date < suspendForm.start_date) {
      setSuspendError('End date cannot be earlier than start date.');
      return;
    }
    setConfirmSuspendOpen(true);
  }

  async function confirmSuspend() {
    if (!suspendTarget) return;
    setBusy(true);
    setSuspendError('');
    try {
      const updated = await suspendUserAccount(suspendTarget.uid, {
        reason: suspendForm.reason.trim(),
        start_date: suspendForm.start_date,
        end_date: suspendForm.end_date,
        admin_remark: suspendForm.admin_remark.trim(),
      });
      replaceUser(updated);
      setConfirmSuspendOpen(false);
      setSuspendTarget(null);
      setSuccessMsg(`Suspended ${updated.name}'s account until ${formatDate(updated.suspensionEndDate)}.`);
      showToast('User account suspended.');
    } catch (err) {
      setConfirmSuspendOpen(false);
      setSuspendError(err?.message || 'Failed to suspend account.');
    } finally {
      setBusy(false);
    }
  }

  function openExtendModal(u) {
    setExtendTarget(u);
    setExtendForm({ end_date: u.suspensionEndDate || TODAY(), admin_remark: '' });
    setExtendError('');
  }

  async function handleExtendSubmit(e) {
    e.preventDefault();
    if (!extendTarget) return;
    setExtendError('');
    if (!extendForm.end_date) {
      setExtendError('Please select a new end date.');
      return;
    }
    if (extendTarget.suspensionStartDate && extendForm.end_date < extendTarget.suspensionStartDate) {
      setExtendError('New end date cannot be earlier than start date.');
      return;
    }
    setBusy(true);
    try {
      const updated = await extendUserSuspension(extendTarget.uid, {
        end_date: extendForm.end_date,
        admin_remark: extendForm.admin_remark.trim(),
      });
      replaceUser(updated);
      setExtendTarget(null);
      setSuccessMsg(`Extended suspension for ${updated.name} to ${formatDate(updated.suspensionEndDate)}.`);
      showToast('Suspension extended.');
    } catch (err) {
      setExtendError(err?.message || 'Could not extend suspension.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmLift() {
    if (!liftTarget) return;
    setBusy(true);
    try {
      const updated = await liftUserSuspension(liftTarget.uid, {
        admin_remark: 'Suspension lifted by administrator.',
      });
      replaceUser(updated);
      setLiftTarget(null);
      setSuccessMsg(`Suspension lifted for ${updated.name}. Account is now Active.`);
      showToast('Suspension lifted.');
    } catch (err) {
      showToast(err?.message || 'Could not lift suspension.', 'error');
      setLiftTarget(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-campus-700">
          Administrator Console
        </p>
        <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
          <ShieldBan className="h-7 w-7 text-campus-800" aria-hidden="true" />
          Suspension Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage student and teacher suspensions separately with full audit history. Administrator
          accounts cannot be suspended.
        </p>
      </div>

      {/* Separate Counts */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Total Students</p>
          <p className="mt-1 font-display text-2xl font-bold text-campus-900">
            {counts.totalStudents}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Suspended Students</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-700">
            {counts.suspendedStudents}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Total Teachers</p>
          <p className="mt-1 font-display text-2xl font-bold text-campus-900">
            {counts.totalTeachers}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Suspended Teachers</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-700">
            {counts.suspendedTeachers}
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Separated Tabs */}
      <div
        role="tablist"
        aria-label="Suspension sections"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1 max-w-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'student'}
          onClick={() => {
            setActiveTab('student');
            setSearch('');
            setStatusFilter('all');
            setDeptFilter('All');
          }}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'student'
              ? 'bg-campus-800 text-white shadow-sm'
              : 'text-slate-600 hover:bg-white/80 hover:text-campus-900'
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          Student Suspensions ({filteredStudents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'teacher'}
          onClick={() => {
            setActiveTab('teacher');
            setSearch('');
            setStatusFilter('all');
            setDeptFilter('All');
          }}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'teacher'
              ? 'bg-campus-800 text-white shadow-sm'
              : 'text-slate-600 hover:bg-white/80 hover:text-campus-900'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Teacher Suspensions ({filteredTeachers.length})
        </button>
      </div>

      {/* Filters */}
      <section className="card p-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="susp-search" className="mb-1 block text-xs font-medium text-slate-600">
            Search {activeTab === 'teacher' ? 'Teachers' : 'Students'}
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="susp-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'teacher'
                  ? 'Name, email, employee ID, designation...'
                  : 'Name, email, roll number, department...'
              }
              className="input-field pl-9 py-2 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Department</label>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="input-field py-2 text-xs w-56"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field py-2 text-xs w-40"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="scheduled">Scheduled</option>
            <option value="suspended">Suspended</option>
            <option value="expired">Suspension Expired</option>
          </select>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadUsers} />}

      {loading ? (
        <LoadingState message={`Loading ${activeTab} accounts...`} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={activeTab === 'teacher' ? BookOpen : GraduationCap}
          title={
            activeTab === 'teacher'
              ? 'No matching teacher accounts'
              : 'No matching student accounts'
          }
          description="Try adjusting your search query or filters."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
              {activeTab === 'student' ? (
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-3 py-3">Roll No.</th>
                  <th className="px-3 py-3">Department</th>
                  <th className="px-3 py-3">Year / Sem / Div</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Suspension Details</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              ) : (
                <tr>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-3 py-3">Employee ID</th>
                  <th className="px-3 py-3">Department</th>
                  <th className="px-3 py-3">Designation</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Suspension Details</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((u) => {
                const eff = getEffectiveSuspensionStatus(u);
                const badge = getSuspensionBadgeInfo(eff);
                const hasSusp = u.accountStatus === 'suspended';

                return (
                  <tr key={u.uid}>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-campus-900">
                      {activeTab === 'student' ? u.rollNumber || '—' : u.employeeId || '—'}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 max-w-[180px]">
                      {normalizeDepartment(u.department) || '—'}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600">
                      {activeTab === 'student'
                        ? [
                            u.engineeringYear,
                            u.semester,
                            u.division ? `Div ${u.division}` : 'Div: Not assigned',
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : u.designation || '—'}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 max-w-[200px]">
                      {hasSusp ? (
                        <div>
                          <p className="font-medium text-slate-800 truncate">
                            {u.suspensionReason || '—'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatDate(u.suspensionStartDate)} – {formatDate(u.suspensionEndDate)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!hasSusp ? (
                          <button
                            type="button"
                            onClick={() => openSuspendModal(u)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                          >
                            <Ban className="h-3 w-3" />
                            Suspend
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openExtendModal(u)}
                              className="btn-secondary px-2 py-1 text-[11px]"
                              title="Extend suspension"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              Extend
                            </button>
                            <button
                              type="button"
                              onClick={() => setLiftTarget(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-tealaccent-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-tealaccent-800"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Lift
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(u)}
                          className="btn-secondary px-2 py-1 text-[11px]"
                          title="View history"
                        >
                          <History className="h-3 w-3" />
                          {u.suspensionHistory?.length || 0}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Suspend Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-campus-900">Suspend User</h2>
                <p className="text-xs text-slate-500">{suspendTarget.name} ({suspendTarget.role})</p>
              </div>
              <button type="button" onClick={() => setSuspendTarget(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={validateSuspend} className="p-6 space-y-4">
              {suspendError && <ErrorBanner message={suspendError} />}
              <div>
                <label className="label-text">Suspension Reason *</label>
                <input
                  type="text"
                  value={suspendForm.reason}
                  onChange={(e) => setSuspendForm({ ...suspendForm, reason: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Start Date *</label>
                  <input
                    type="date"
                    value={suspendForm.start_date}
                    onChange={(e) => setSuspendForm({ ...suspendForm, start_date: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label-text">End Date *</label>
                  <input
                    type="date"
                    min={suspendForm.start_date}
                    value={suspendForm.end_date}
                    onChange={(e) => setSuspendForm({ ...suspendForm, end_date: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="label-text">Admin Remarks (Optional)</label>
                <textarea
                  rows={3}
                  value={suspendForm.admin_remark}
                  onChange={(e) => setSuspendForm({ ...suspendForm, admin_remark: e.target.value })}
                  className="input-field resize-y"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSuspendTarget(null)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-danger">Continue</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extend Modal */}
      {extendTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-campus-900">Extend Suspension</h2>
                <p className="text-xs text-slate-500">{extendTarget.name}</p>
              </div>
              <button type="button" onClick={() => setExtendTarget(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleExtendSubmit} className="p-6 space-y-4">
              {extendError && <ErrorBanner message={extendError} />}
              <div>
                <label className="label-text">New End Date *</label>
                <input
                  type="date"
                  min={extendTarget.suspensionStartDate || undefined}
                  value={extendForm.end_date}
                  onChange={(e) => setExtendForm({ ...extendForm, end_date: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label-text">Updated Admin Remarks (Optional)</label>
                <textarea
                  rows={3}
                  value={extendForm.admin_remark}
                  onChange={(e) => setExtendForm({ ...extendForm, admin_remark: e.target.value })}
                  className="input-field resize-y"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setExtendTarget(null)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={busy} className="btn-primary">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Extension
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-campus-900">Suspension History</h2>
                <p className="text-xs text-slate-500">{historyTarget.name} ({historyTarget.email})</p>
              </div>
              <button type="button" onClick={() => setHistoryTarget(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-6">
              {!historyTarget.suspensionHistory?.length ? (
                <p className="py-6 text-center text-sm text-slate-500">No suspension history recorded.</p>
              ) : (
                <ul className="space-y-3">
                  {historyTarget.suspensionHistory.map((item, idx) => (
                    <li key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-campus-900">{item.action}</span>
                        <span className="text-slate-500">{formatDateTime(item.performedAt)}</span>
                      </div>
                      {item.reason && <p className="text-slate-700"><strong>Reason:</strong> {item.reason}</p>}
                      {(item.startDate || item.endDate) && (
                        <p className="text-slate-600">
                          <strong>Dates:</strong> {formatDate(item.startDate)} – {formatDate(item.endDate)}
                        </p>
                      )}
                      {item.adminRemark && <p className="text-slate-600"><strong>Remarks:</strong> {item.adminRemark}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-slate-100 px-6 py-3 flex justify-end">
              <button type="button" onClick={() => setHistoryTarget(null)} className="btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmSuspendOpen}
        title="Confirm Account Suspension"
        message={
          suspendTarget
            ? `Suspend ${suspendTarget.name} (${suspendTarget.role}) from ${formatDate(
                suspendForm.start_date
              )} to ${formatDate(suspendForm.end_date)}?`
            : ''
        }
        confirmLabel="Suspend User"
        variant="danger"
        busy={busy}
        onConfirm={confirmSuspend}
        onCancel={() => !busy && setConfirmSuspendOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(liftTarget)}
        title="Lift Suspension?"
        message={liftTarget ? `Restore full access for ${liftTarget.name} (${liftTarget.role}) immediately?` : ''}
        confirmLabel="Lift Suspension"
        variant="warning"
        busy={busy}
        onConfirm={confirmLift}
        onCancel={() => !busy && setLiftTarget(null)}
      />
    </div>
  );
}
