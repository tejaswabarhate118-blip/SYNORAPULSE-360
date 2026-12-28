import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  reviewTeacherLeaveApplication,
  subscribeTeacherLeaveApplications,
} from '../services/campusStore';
import { formatDate, formatDateTime } from '../utils/format';
import { normalizeDepartment } from '../utils/departments';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

export default function AdminTeacherLeavePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [remarks, setRemarks] = useState({});
  const [pendingAction, setPendingAction] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeTeacherLeaveApplications({
      onUpdate: (list) => {
        setApps(list);
        setLoading(false);
      },
      onError: (err) => {
        setError(err?.message || 'Unable to load teacher leave applications.');
        setLoading(false);
      },
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(
    () => apps.filter((a) => (statusFilter === 'All' ? true : a.status === statusFilter)),
    [apps, statusFilter]
  );

  async function confirmDecision() {
    if (!pendingAction) return;
    setBusy(true);
    try {
      await reviewTeacherLeaveApplication(
        pendingAction.app.id,
        pendingAction.decision,
        remarks[pendingAction.app.id] ?? pendingAction.app.adminRemark ?? '',
        user
      );
      showToast(`Teacher leave ${pendingAction.decision.toLowerCase()}.`);
      setPendingAction(null);
    } catch (err) {
      showToast(err?.message || 'Failed to update leave status.', 'error');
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
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Teacher Leave Requests
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review and approve or reject faculty leave applications.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              statusFilter === st
                ? 'border-campus-800 bg-campus-800 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState message="Loading teacher leave requests..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No teacher leave requests"
          description="Submitted faculty leave requests will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => (
            <article key={app.id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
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
                    {app.teacherName}
                    {app.employeeId && (
                      <span className="ml-1 font-mono text-xs font-normal text-slate-500">
                        ({app.employeeId})
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {normalizeDepartment(app.department)} · {app.teacherEmail}
                  </p>
                </div>
                {app.documentUrl && (
                  <a
                    href={app.documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {app.documentName || 'View Document'}
                  </a>
                )}
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-campus-900">
                  {app.reason === 'Other' && app.customReason
                    ? `Other — ${app.customReason}`
                    : app.reason}
                </p>
                <p className="mt-1 text-slate-600">{app.description}</p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end pt-2 border-t border-slate-100">
                <input
                  type="text"
                  value={remarks[app.id] ?? app.adminRemark ?? ''}
                  onChange={(e) => setRemarks((p) => ({ ...p, [app.id]: e.target.value }))}
                  placeholder="Optional admin remark..."
                  className="input-field py-1.5 text-xs flex-1"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={app.status === 'Approved'}
                    onClick={() => setPendingAction({ app, decision: 'Approved' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-tealaccent-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-tealaccent-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={app.status === 'Rejected'}
                    onClick={() => setPendingAction({ app, decision: 'Rejected' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.decision === 'Approved'
            ? 'Approve Teacher Leave?'
            : 'Reject Teacher Leave?'
        }
        message={
          pendingAction
            ? `Mark ${pendingAction.app.teacherName}'s leave request as ${pendingAction.decision}?`
            : ''
        }
        confirmLabel={pendingAction?.decision === 'Approved' ? 'Approve' : 'Reject'}
        variant={pendingAction?.decision === 'Rejected' ? 'danger' : 'warning'}
        busy={busy}
        onConfirm={confirmDecision}
        onCancel={() => !busy && setPendingAction(null)}
      />
    </div>
  );
}
