import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createLeaveApplication,
  subscribeLeaveApplications,
  uploadFile,
} from '../services/campusStore';
import { formatDate, formatDateTime } from '../utils/format';
import { normalizeDepartment } from '../utils/departments';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

const LEAVE_REASONS = [
  'Medical / Health Issue',
  'Family Function / Emergency',
  'Academic Event / Competition',
  'Personal Work',
  'Travel / Out of Station',
  'Other',
];

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);
const ALLOWED_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
const MAX_DOC_BYTES = 10 * 1024 * 1024;

function dayCount(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const s = new Date(startDate);
  const e = new Date(endDate);
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
}

export default function LeaveApplicationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    startDate: '',
    endDate: '',
    reason: LEAVE_REASONS[0],
    customReason: '',
    description: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const prevStatusesRef = useRef({});
  const initializedRef = useRef(false);

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsubscribe = subscribeLeaveApplications({
      studentId: user.uid,
      onUpdate: (items) => {
        // Notify student in-app when an admin approves/rejects an application
        if (initializedRef.current) {
          for (const item of items) {
            const prev = prevStatusesRef.current[item.id];
            if (prev && prev !== item.status && (item.status === 'Approved' || item.status === 'Rejected')) {
              showToast(
                `Your leave application (${formatDate(item.startDate)} – ${formatDate(item.endDate)}) was ${item.status}.`,
                item.status === 'Approved' ? 'success' : 'error'
              );
            }
          }
        }
        const nextMap = {};
        for (const item of items) nextMap[item.id] = item.status;
        prevStatusesRef.current = nextMap;
        initializedRef.current = true;

        setApplications(items);
        setLoading(false);
      },
      onError: (err) => {
        setLoadError(err?.message || 'Unable to load leave application history.');
        setLoading(false);
      },
    });
    return () => unsubscribe();
  }, [user.uid, showToast]);

  function handleFileChange(e) {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.has(ext) && !ALLOWED_TYPES.has(file.type)) {
      setFileError('Only PDF, JPG, JPEG, and PNG files are supported.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setFileError('Supporting document must be smaller than 10 MB.');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  }

  function clearFile() {
    setSelectedFile(null);
    setFileError('');
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (!form.startDate || !form.endDate) {
      setFormError('Please select both a start date and an end date.');
      return;
    }
    if (form.endDate < form.startDate) {
      setFormError('End date cannot be earlier than the start date.');
      return;
    }
    if (form.reason === 'Other' && !form.customReason.trim()) {
      setFormError('Please enter your custom leave reason.');
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError('Please enter a brief description (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      let documentMeta = { url: '', name: '' };
      if (selectedFile) {
        documentMeta = await uploadFile(
          selectedFile,
          `leave-documents/${user.uid}`,
          (pct) => setUploadProgress(pct)
        );
      }
      await createLeaveApplication(form, user, documentMeta);
      showToast('Leave application submitted successfully.');
      setForm({
        startDate: '',
        endDate: '',
        reason: LEAVE_REASONS[0],
        customReason: '',
        description: '',
      });
      clearFile();
    } catch (err) {
      setFormError(err?.message || 'Could not submit leave application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const reviewedAlerts = applications.filter(
    (app) => app.status === 'Approved' || app.status === 'Rejected'
  );
  const totalDays = dayCount(form.startDate, form.endDate);
  const suspended = isCurrentlySuspended(user);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Student Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
          Leave Application
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Submit a leave request with supporting documents and track administrator decisions.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      {/* Recent decision notification banner */}
      {reviewedAlerts.length > 0 && (
        <div
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            reviewedAlerts[0].status === 'Approved'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {reviewedAlerts[0].status === 'Approved' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          )}
          <div className="text-xs sm:text-sm">
            <span className="font-semibold">Latest update:</span> Your leave request for{' '}
            <strong>
              {formatDate(reviewedAlerts[0].startDate)} – {formatDate(reviewedAlerts[0].endDate)}
            </strong>{' '}
            was <strong>{reviewedAlerts[0].status}</strong>.
            {(reviewedAlerts[0].reviewerRemark || reviewedAlerts[0].adminRemark) && (
              <span className="block mt-0.5 opacity-90">
                Remark: {reviewedAlerts[0].reviewerRemark || reviewedAlerts[0].adminRemark}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Application Form */}
      <section className="card p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-bold text-campus-900">New Leave Request</h2>
          {totalDays > 0 && (
            <span className="rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-3 py-1 text-xs font-semibold text-tealaccent-800">
              {totalDays} {totalDays === 1 ? 'day' : 'days'}
            </span>
          )}
        </div>

        {/* Auto-filled Student Info */}
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Full Name</p>
            <p className="mt-0.5 text-sm font-semibold text-campus-900">
              {user?.name || '—'}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Department</p>
            <p className="mt-0.5 text-sm font-medium text-slate-800">
              {normalizeDepartment(user?.department) || '—'}
              <span className="ml-1.5 text-xs text-slate-500">
                (Div: {user?.division || 'Not assigned'})
              </span>
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Roll Number / ID</p>
            <p className="mt-0.5 font-mono text-sm font-medium text-slate-800">
              {user?.rollNumber || '—'}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Email</p>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
              {user?.email || '—'}
            </p>
          </div>
        </div>

        {formError && <ErrorBanner message={formError} />}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="leave-start" className="label-text">
                Start Date *
              </label>
              <input
                id="leave-start"
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="leave-end" className="label-text">
                End Date *
              </label>
              <input
                id="leave-end"
                type="date"
                required
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="leave-reason" className="label-text">
                Leave Reason *
              </label>
              <select
                id="leave-reason"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="input-field"
              >
                {LEAVE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            {form.reason === 'Other' && (
              <div>
                <label htmlFor="leave-custom-reason" className="label-text">
                  Specify Custom Reason *
                </label>
                <input
                  id="leave-custom-reason"
                  type="text"
                  required
                  value={form.customReason}
                  onChange={(e) => setForm({ ...form, customReason: e.target.value })}
                  placeholder="Enter your leave reason"
                  className="input-field"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="leave-desc" className="label-text">
              Detailed Description *
            </label>
            <textarea
              id="leave-desc"
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain the reason for your leave, affected classes/exams if any, and contact notes."
              className="input-field resize-y"
            />
          </div>

          {/* Supporting Document Upload */}
          <div>
            <label htmlFor="leave-doc" className="label-text">
              Supporting Document (Optional — PDF, JPG, JPEG, PNG, max 10 MB)
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                id="leave-doc"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                {selectedFile ? 'Change File' : 'Upload Document'}
              </button>
              {selectedFile && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                  <FileText className="h-3.5 w-3.5 text-campus-700" />
                  <span className="max-w-[200px] truncate font-medium">{selectedFile.name}</span>
                  <button
                    type="button"
                    onClick={clearFile}
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Remove selected file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            {fileError && <p className="mt-1.5 text-xs text-red-600">{fileError}</p>}
            {submitting && selectedFile && uploadProgress > 0 && (
              <div className="mt-2 max-w-sm">
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span>Uploading document...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-tealaccent-600 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={submitting || suspended}
              className="btn-primary px-6 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit Leave Application
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Previous Leave History */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-campus-800" />
            <h2 className="text-base font-semibold text-campus-900">
              My Leave Application History ({applications.length})
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState message="Loading leave applications..." />
          </div>
        ) : loadError ? (
          <div className="p-5">
            <ErrorBanner message={loadError} />
          </div>
        ) : applications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title="No leave applications yet"
              description="Submit the form above to apply for leave. Your application history and admin decisions will appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {applications.map((app) => {
              const displayReason =
                app.reason === 'Other' && app.customReason
                  ? `Other — ${app.customReason}`
                  : app.reason;
              return (
                <li key={app.id} className="p-5 space-y-2.5">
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
                      <p className="text-sm font-semibold text-slate-900">{displayReason}</p>
                    </div>
                    {app.documentUrl && (
                      <a
                        href={app.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-campus-800 hover:bg-slate-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {app.documentName || 'View Document'}
                      </a>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{app.description}</p>

                  {(app.reviewerRemark || app.adminRemark) && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
                      <span className="font-semibold text-campus-900">
                        {app.reviewedByRole === 'teacher' ? 'Teacher Remark:' : 'Remark:'}
                      </span>{' '}
                      {app.reviewerRemark || app.adminRemark}
                      {app.reviewedAt && (
                        <span className="ml-2 text-slate-500">
                          ({formatDateTime(app.reviewedAt)})
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
