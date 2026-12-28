import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  Filter,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  reviewLeaveApplication,
  subscribeLeaveApplications,
} from '../services/campusStore';
import { formatDate, formatDateTime } from '../utils/format';
import { normalizeDepartment } from '../utils/departments';
import { ALL_SEMESTERS, ENGINEERING_YEARS } from '../data/subjectCatalog';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected'];

export default function TeacherStudentLeavePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suspended = isCurrentlySuspended(user);

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [remarks, setRemarks] = useState({});
  const [pendingAction, setPendingAction] = useState(null); // { app, decision }
  const [processing, setProcessing] = useState(false);

  const teacherDept = user?.department || '';

  useEffect(() => {
    setLoading(true);
    setError('');
    const unsub = subscribeLeaveApplications({
      department: teacherDept || undefined,
      onUpdate: (items) => {
        setApplications(items);
        setLoading(false);
      },
      onError: (err) => {
        setError(err?.message || 'Unable to load student leave applications.');
        setLoading(false);
      },
    });
    return () => unsub();
  }, [teacherDept]);

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (statusFilter !== 'All' && app.status !== statusFilter) return false;
      if (yearFilter !== 'All') {
        const y = String(app.engineeringYear || '').toLowerCase();
        if (!y.includes(yearFilter.toLowerCase())) return false;
      }
      if (divisionFilter !== 'All' && (app.division || '') !== divisionFilter) {
        return false;
      }
      if (semesterFilter !== 'All' && app.semester && app.semester !== semesterFilter) {
        return false;
      }
      if (fromDate && app.endDate && app.endDate < fromDate) return false;
      if (toDate && app.startDate && app.startDate > toDate) return false;
      return true;
    });
  }, [applications, statusFilter, yearFilter, divisionFilter, semesterFilter, fromDate, toDate]);

  const counts = useMemo(
    () => ({
      All: applications.length,
      Pending: applications.filter((a) => a.status === 'Pending').length,
      Approved: applications.filter((a) => a.status === 'Approved').length,
      Rejected: applications.filter((a) => a.status === 'Rejected').length,
    }),
    [applications]
  );

  async function confirmDecision() {
    if (!pendingAction) return;
    const { app, decision } = pendingAction;
    const remark = remarks[app.id] ?? app.reviewerRemark ?? app.adminRemark ?? '';

    setProcessing(true);
    try {
      await reviewLeaveApplication(app.id, decision, remark, user);
      showToast(`Student leave ${decision.toLowerCase()}.`);
      setPendingAction(null);
    } catch (err) {
      showToast(err?.message || 'Failed to update leave application status.', 'error');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
          Student Leave Manager
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review and approve or reject student leave requests for{' '}
          <strong>{normalizeDepartment(teacherDept) || 'your department'}</strong>.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      {/* KPI Row */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`card p-4 text-left transition-colors ${
              statusFilter === st
                ? 'border-campus-800 bg-campus-50/50 ring-1 ring-campus-800/10'
                : 'hover:border-slate-300'
            }`}
          >
            <p className="text-xs font-medium text-slate-500">{st}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-campus-900">
              {counts[st]}
            </p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <section className="card p-4 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 pr-2 pb-2">
          <Filter className="h-3.5 w-3.5" />
          Filters
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Year</label>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="All">All Years</option>
            {ENGINEERING_YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Division</label>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="All">All Divisions</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
            <option value="D">D</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Semester</label>
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="All">All Semesters</option>
            {ALL_SEMESTERS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-field py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-field py-1.5 text-xs"
          />
        </div>
        {(statusFilter !== 'All' || yearFilter !== 'All' || semesterFilter !== 'All' || fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter('All');
              setYearFilter('All');
              setSemesterFilter('All');
              setFromDate('');
              setToDate('');
            }}
            className="btn-secondary py-1.5 text-xs"
          >
            Clear
          </button>
        )}
      </section>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState message="Loading student leave applications..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No matching student leave applications"
          description="Student leave applications submitted in your department will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => {
            const displayReason =
              app.reason === 'Other' && app.customReason
                ? `Other — ${app.customReason}`
                : app.reason;
            const remarkValue = remarks[app.id] ?? app.reviewerRemark ?? app.adminRemark ?? '';

            return (
              <article key={app.id} className="card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <StatusBadge value={app.status || 'Pending'} />
                      <span className="text-xs font-semibold text-campus-800">
                        {formatDate(app.startDate)} – {formatDate(app.endDate)}
                      </span>
                      <span className="text-xs text-slate-500">
                        Applied {formatDateTime(app.appliedAt)}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">
                      {app.studentName}
                      {app.rollNumber && (
                        <span className="ml-1.5 font-mono text-xs font-medium text-slate-500">
                          ({app.rollNumber})
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {normalizeDepartment(app.department) || '—'}
                      {` · Div: ${app.division || 'Not assigned'}`}
                      {app.engineeringYear ? ` · ${app.engineeringYear}` : ''}
                      {app.semester ? ` · ${app.semester}` : ''}
                    </p>
                  </div>

                  {app.documentUrl && (
                    <div className="flex items-center gap-2">
                      <a
                        href={app.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-campus-800 hover:bg-slate-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View
                      </a>
                      <a
                        href={app.documentUrl}
                        download={app.documentName || 'leave-document'}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {app.documentName || 'Download'}
                      </a>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-1 text-sm">
                  <p className="font-semibold text-campus-900">{displayReason}</p>
                  <p className="text-slate-600 leading-relaxed">{app.description}</p>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor={`tr-${app.id}`}
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Teacher Remark (Optional)
                    </label>
                    <input
                      id={`tr-${app.id}`}
                      type="text"
                      value={remarkValue}
                      onChange={(e) => setRemarks((p) => ({ ...p, [app.id]: e.target.value }))}
                      placeholder="Add an optional remark for the student..."
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={suspended || app.status === 'Approved'}
                      onClick={() => setPendingAction({ app, decision: 'Approved' })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-tealaccent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-tealaccent-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={suspended || app.status === 'Rejected'}
                      onClick={() => setPendingAction({ app, decision: 'Rejected' })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>

                {app.reviewedAt && (
                  <p className="text-[11px] text-slate-500">
                    Last reviewed by {app.reviewedBy || 'Faculty'}
                    {app.reviewedByRole ? ` (${app.reviewedByRole})` : ''} on{' '}
                    {formatDateTime(app.reviewedAt)}.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.decision === 'Approved'
            ? 'Approve Student Leave?'
            : 'Reject Student Leave?'
        }
        message={
          pendingAction
            ? `Confirm marking ${pendingAction.app.studentName}'s leave (${formatDate(
                pendingAction.app.startDate
              )} – ${formatDate(pendingAction.app.endDate)}) as ${pendingAction.decision}.`
            : ''
        }
        confirmLabel={pendingAction?.decision === 'Approved' ? 'Approve Leave' : 'Reject Leave'}
        variant={pendingAction?.decision === 'Rejected' ? 'danger' : 'warning'}
        busy={processing}
        onConfirm={confirmDecision}
        onCancel={() => !processing && setPendingAction(null)}
      />
    </div>
  );
}
