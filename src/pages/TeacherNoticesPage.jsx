import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Loader2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteSubjectNotice,
  getSubjectNotices,
  saveSubjectNotice,
  uploadFile,
} from '../services/campusStore';
import { formatDate, formatFilenameAsTitle } from '../utils/format';
import { normalizeDepartment } from '../utils/departments';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function TeacherNoticesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suspended = isCurrentlySuspended(user);
  const assignedSubjects = Array.isArray(user?.subjects) ? user.subjects : [];

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: assignedSubjects[0] || '',
    department: normalizeDepartment(user?.department) || '',
    engineeringYear: user?.engineeringYear || '',
    semester: user?.semester || '',
    date: TODAY(),
    attachmentUrl: '',
    attachmentName: '',
  });
  const [file, setFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadNotices() {
    setLoading(true);
    setLoadErr('');
    try {
      setNotices(await getSubjectNotices({ createdBy: user.uid }));
    } catch (err) {
      setLoadErr(err?.message || 'Unable to load subject notices.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotices();
  }, [user.uid]);

  function handleFileSelect(selected) {
    setFile(selected);
    setFormErr('');
    if (selected && !form.title.trim()) {
      const derived = formatFilenameAsTitle(selected.name);
      if (derived) {
        setForm((prev) => ({ ...prev, title: prev.title.trim() ? prev.title : derived }));
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormErr('');
    if (!form.subject || !assignedSubjects.includes(form.subject)) {
      setFormErr('Select one of your assigned subjects.');
      return;
    }
    const hasAttachment = Boolean(file || form.attachmentUrl || form.attachmentName);
    const effectiveTitle =
      form.title.trim() || (file ? formatFilenameAsTitle(file.name) : '');

    if (!effectiveTitle && !form.description.trim() && !hasAttachment) {
      setFormErr('Please add a title, description, or attachment.');
      return;
    }
    setSaving(true);
    try {
      let attachmentUrl = form.attachmentUrl;
      let attachmentName = form.attachmentName;
      if (file) {
        const up = await uploadFile(file, `subject-notices/${user.uid}`);
        attachmentUrl = up.url || attachmentUrl;
        attachmentName = up.name || attachmentName;
      }
      await saveSubjectNotice(
        { ...form, title: effectiveTitle, attachmentUrl, attachmentName },
        user,
        editingId
      );
      showToast(editingId ? 'Notice updated.' : 'Subject notice published.');
      setEditingId(null);
      setForm({
        title: '',
        description: '',
        subject: assignedSubjects[0] || '',
        department: normalizeDepartment(user?.department) || '',
        engineeringYear: user?.engineeringYear || '',
        semester: user?.semester || '',
        date: TODAY(),
        attachmentUrl: '',
        attachmentName: '',
      });
      setFile(null);
      await loadNotices();
    } catch (err) {
      setFormErr(err?.message || 'Could not save notice.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(n) {
    setEditingId(n.id);
    setForm({
      title: n.title || '',
      description: n.description || '',
      subject: n.subject || assignedSubjects[0] || '',
      department: n.department || normalizeDepartment(user?.department) || '',
      engineeringYear: n.engineeringYear || user?.engineeringYear || '',
      semester: n.semester || user?.semester || '',
      date: n.date || TODAY(),
      attachmentUrl: n.attachmentUrl || '',
      attachmentName: n.attachmentName || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSubjectNotice(deleteTarget.id);
      showToast('Subject notice deleted.');
      setDeleteTarget(null);
      await loadNotices();
    } catch (err) {
      showToast(err?.message || 'Could not delete notice.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Subject Notices
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Post announcements scoped strictly to your assigned subjects, department, year, and
          semester.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      <section className="card p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-campus-900">
          {editingId ? 'Edit Subject Notice' : 'Publish Subject Notice'}
        </h2>

        {assignedSubjects.length === 0 ? (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
            No subjects are assigned to your profile yet. Contact an administrator before posting
            subject notices.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formErr && <ErrorBanner message={formErr} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Lab Submission Deadline Extended"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Subject *</label>
                <select
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="input-field"
                >
                  {assignedSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-text">
                Description {file || form.attachmentName ? '(Optional with attachment)' : ''}
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input-field resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="input-field py-1.5 text-xs w-40"
                />
                <label className="btn-secondary text-xs cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {file ? file.name : 'Attachment (Optional)'}
                  <input
                    type="file"
                    accept=".pdf,.docx,image/*"
                    className="sr-only"
                    onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={saving || suspended}
                className="btn-primary px-6 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {editingId ? 'Save Changes' : 'Publish Notice'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-campus-900">
            My Subject Notices ({notices.length})
          </h2>
        </div>
        {loading ? (
          <div className="p-6"><LoadingState message="Loading notices..." /></div>
        ) : loadErr ? (
          <div className="p-5"><ErrorBanner message={loadErr} onRetry={loadNotices} /></div>
        ) : notices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={BookOpen}
              title="No subject notices yet"
              description="Announcements you post for your assigned subjects will appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {notices.map((n) => (
              <li key={n.id} className="p-5 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value="Subject-Specific" />
                    <span className="rounded bg-campus-50 px-2 py-0.5 text-[11px] font-semibold text-campus-800">
                      {n.subject}
                    </span>
                    <span className="text-xs text-slate-500">{formatDate(n.date)}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600">{n.description}</p>
                  {n.attachmentUrl && (
                    <a
                      href={n.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-tealaccent-700 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {n.attachmentName || 'View Attachment'}
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(n)}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(n)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Subject Notice?"
        message={`Delete "${deleteTarget?.title}"? Students will no longer see it.`}
        confirmLabel="Delete Notice"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
