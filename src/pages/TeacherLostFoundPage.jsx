import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, SearchCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getLostFoundReports, updateLostFoundStatus } from '../services/campusStore';
import { formatDate } from '../utils/format';
import { DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

export default function TeacherLostFoundPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suspended = isCurrentlySuspended(user);

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('All');

  const [notes, setNotes] = useState({});
  const [pendingAction, setPendingAction] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadReports() {
    setLoading(true);
    setError('');
    try {
      setReports(await getLostFoundReports());
    } catch (err) {
      setError(err?.message || 'Unable to load Lost & Found reports.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (deptFilter !== 'All' && normalizeDepartment(r.department) !== deptFilter) return false;
      return true;
    });
  }, [reports, typeFilter, statusFilter, deptFilter]);

  async function confirmUpdate() {
    if (!pendingAction) return;
    setBusy(true);
    try {
      await updateLostFoundStatus(pendingAction.report.id, pendingAction.status, {
        reviewNote: notes[pendingAction.report.id] ?? pendingAction.report.reviewNote ?? '',
        reviewedBy: user.name || user.email || 'Teacher',
      });
      showToast(`Report marked as ${pendingAction.status}.`);
      setPendingAction(null);
      await loadReports();
    } catch (err) {
      showToast(err?.message || 'Could not update report status.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Review Lost &amp; Found
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect campus Lost &amp; Found reports, add review notes, and update resolution status.
          Private contact information is kept hidden.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      <section className="card p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Type</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="all">All Types</option>
            <option value="lost">Lost</option>
            <option value="found">Found</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">Department</label>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      {loading ? (
        <LoadingState message="Loading Lost & Found reports..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchCheck}
          title="No matching reports"
          description="Try adjusting your filters."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <article key={rep.id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <StatusBadge value={rep.type} />
                    <StatusBadge value={rep.status} />
                    <span className="text-xs text-slate-500">
                      {rep.location} · {formatDate(rep.date)}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{rep.itemName}</h2>
                  <p className="text-xs text-slate-500">
                    Reported by {rep.reporterName || 'Campus Member'}
                    {rep.department ? ` · ${normalizeDepartment(rep.department)}` : ''}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-600">{rep.description}</p>

              {rep.reviewNote && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <strong>Review Note:</strong> {rep.reviewNote}
                </p>
              )}

              <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={notes[rep.id] ?? rep.reviewNote ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                  placeholder="Add optional review note..."
                  className="input-field py-1.5 text-xs flex-1"
                />
                <button
                  type="button"
                  disabled={suspended}
                  onClick={() =>
                    setPendingAction({
                      report: rep,
                      status: rep.status === 'resolved' ? 'open' : 'resolved',
                    })
                  }
                  className="btn-secondary py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {rep.status === 'resolved' ? 'Reopen Report' : 'Mark Resolved'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Update Report Status?"
        message={
          pendingAction
            ? `Change status of "${pendingAction.report.itemName}" to "${pendingAction.status}"?`
            : ''
        }
        confirmLabel="Confirm"
        variant="warning"
        busy={busy}
        onConfirm={confirmUpdate}
        onCancel={() => !busy && setPendingAction(null)}
      />
    </div>
  );
}
