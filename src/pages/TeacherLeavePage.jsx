import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createTeacherLeaveApplication,
  subscribeTeacherLeaveApplications,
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

const REASONS = [
  'Medical / Health Leave',
  'Casual Leave',
  'Earned / Privilege Leave',
  'Academic Conference / Duty Leave',
  'Family Emergency',
  'Other',
];

const ALLOWED_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
const MAX_BYTES = 10 * 1024 * 1024;

export default function TeacherLeavePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef(null);
  const suspended = isCurrentlySuspended(user);

  const [form, setForm] = useState({
    startDate: '',
    endDate: '',
    reason: REASONS[0],
    customReason: '',
    description: '',
  });
  const [file, setFile] = useState(null);
  const [fileErr, setFileErr] = useState('');
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState('');

  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeTeacherLeaveApplications({
      teacherId: user.uid,
      onUpdate: (items) => {
        setApps(items);
        setLoading(false);
      },
      onError: (err) => {
        setLoadErr(err?.message || 'Could not load leave history.');
        setLoading(false);
      },
    });
    return () => unsub();
  }, [user.uid]);

  function onPickFile(e) {
    setFileErr('');
    const f = e.target.files?.[0];
    if (!f) return;
    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.has(ext)) {
      setFileErr('Only PDF, JPG, JPEG, and PNG files are allowed.');
      e.target.value = '';
      return;
    }
    if (f.size > MAX_BYTES) {
      setFileErr('File must be smaller than 10 MB.');
      e.target.value = '';
      return;
    }
    setFile(f);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormErr('');
    if (!form.startDate || !form.endDate) {
      setFormErr('Please select start and end dates.');
      return;
    }
    if (form.endDate < form.startDate) {
      setFormErr('End date cannot be earlier than start date.');
      return;
    }
    if (form.reason === 'Other' && !form.customReason.trim()) {
      setFormErr('Please specify your custom reason.');
      return;
    }
    if (form.description.trim().length < 10) {
      setFormErr('Please enter a description (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    setProgress(0);
    try {
      let docMeta = { url: '', name: '' };
      if (file) {
        docMeta = await uploadFile(file, `teacher-leave-documents/${user.uid}`, setProgress);
      }
      await createTeacherLeaveApplication(form, user, docMeta);
      showToast('Leave request submitted for administrator review.');
      setForm({ startDate: '', endDate: '', reason: REASONS[0], customReason: '', description: '' });
      setFile(null);
      setProgress(0);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setFormErr(err?.message || 'Could not submit leave request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Leave Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Apply for faculty leave and track approval status from campus administrators.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      <section className="card p-6 sm:p-8 space-y-5">
        <h2 className="font-display text-lg font-bold text-campus-900">Apply for Leave</h2>
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Faculty Name</p>
            <p className="mt-0.5 text-sm font-semibold text-campus-900">{user?.name || '—'}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Department</p>
            <p className="mt-0.5 text-sm font-medium text-slate-800">
              {normalizeDepartment(user?.department) || '—'}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">Employee ID</p>
            <p className="mt-0.5 font-mono text-sm font-medium text-slate-800">
              {user?.employeeId || '—'}
            </p>
          </div>
        </div>

        {formErr && <ErrorBanner message={formErr} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tl-start" className="label-text">Start Date *</label>
              <input
                id="tl-start"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="tl-end" className="label-text">End Date *</label>
              <input
                id="tl-end"
                type="date"
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tl-reason" className="label-text">Leave Reason *</label>
              <select
                id="tl-reason"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="input-field"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            {form.reason === 'Other' && (
              <div>
                <label htmlFor="tl-custom" className="label-text">Custom Reason *</label>
                <input
                  id="tl-custom"
                  type="text"
                  value={form.customReason}
                  onChange={(e) => setForm({ ...form, customReason: e.target.value })}
                  className="input-field"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="tl-desc" className="label-text">Description *</label>
            <textarea
              id="tl-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Provide leave details and any lecture coverage notes."
              className="input-field resize-y"
            />
          </div>

          <div>
            <label className="label-text">Supporting Document (Optional — PDF/JPG/PNG)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={onPickFile}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="btn-secondary text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                {file ? 'Change File' : 'Upload Document'}
              </button>
              {file && (
                <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <FileText className="h-3.5 w-3.5 text-campus-700" />
                  <span className="max-w-[200px] truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
            {fileErr && <p className="mt-1 text-xs text-red-600">{fileErr}</p>}
            {submitting && file && progress > 0 && (
              <p className="mt-1 text-xs text-slate-500">Uploading: {progress}%</p>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={submitting || suspended}
              className="btn-primary px-6 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit Leave Request
            </button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-campus-900">
            My Leave History ({apps.length})
          </h2>
        </div>
        {loading ? (
          <div className="p-6"><LoadingState message="Loading leave history..." /></div>
        ) : loadErr ? (
          <div className="p-5"><ErrorBanner message={loadErr} /></div>
        ) : apps.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title="No leave applications yet"
              description="Submitted faculty leave requests and admin decisions will appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {apps.map((app) => (
              <li key={app.id} className="p-5 space-y-2">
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
                    <p className="text-sm font-semibold text-slate-900">
                      {app.reason === 'Other' && app.customReason
                        ? `Other — ${app.customReason}`
                        : app.reason}
                    </p>
                  </div>
                  {app.documentUrl && (
                    <a
                      href={app.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-campus-800 hover:bg-slate-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {app.documentName || 'View Document'}
                    </a>
                  )}
                </div>
                <p className="text-sm text-slate-600">{app.description}</p>
                {app.adminRemark && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <strong>Admin Remark:</strong> {app.adminRemark}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
