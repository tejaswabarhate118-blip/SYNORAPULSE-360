import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import {
  getNotices,
  createNotice,
  updateNotice,
  deleteNotice,
  uploadFile,
} from '../services/campusStore';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatFilenameAsTitle } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const CATEGORIES = ['Academic', 'Campus', 'Scholarship', 'Events', 'IT & Infrastructure'];
const PAGE_SIZE = 6;

const EMPTY_FORM = {
  title: '',
  description: '',
  category: 'Academic',
  date: new Date().toISOString().slice(0, 10),
  attachmentName: '',
  attachmentUrl: '',
};

export default function AdminNoticesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setNotices(await getNotices());
    } catch (err) {
      setError(err?.message || 'Unable to load notices.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      const catOk = categoryFilter === 'All' || n.category === categoryFilter;
      const qOk =
        !q || n.title?.toLowerCase().includes(q) || n.description?.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [notices, search, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFile(null);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(notice) {
    setEditingId(notice.id);
    setForm({
      title: notice.title || '',
      description: notice.description || '',
      category: notice.category || 'Academic',
      date: notice.date || new Date().toISOString().slice(0, 10),
      attachmentName: notice.attachmentName || '',
      attachmentUrl: notice.attachmentUrl || '',
    });
    setFile(null);
    setFormError('');
    setModalOpen(true);
  }

  function handleFileSelect(selected) {
    setFile(selected);
    setFormError('');
    if (selected && !form.title.trim()) {
      const derived = formatFilenameAsTitle(selected.name);
      if (derived) {
        setForm((prev) => ({ ...prev, title: prev.title.trim() ? prev.title : derived }));
      }
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    const hasAttachment = Boolean(file || form.attachmentUrl || form.attachmentName);
    const effectiveTitle =
      form.title.trim() || (file ? formatFilenameAsTitle(file.name) : '');

    if (!effectiveTitle && !form.description.trim() && !hasAttachment) {
      setFormError('Please add a title, description, or attachment.');
      return;
    }
    if (!form.date) {
      setFormError('Date is required.');
      return;
    }
    setSaving(true);
    try {
      let attachmentName = form.attachmentName;
      let attachmentUrl = form.attachmentUrl;
      if (file) {
        const up = await uploadFile(file, 'notices');
        attachmentName = up.name;
        attachmentUrl = up.url;
      }
      if (editingId) {
        await updateNotice(editingId, {
          ...form,
          title: effectiveTitle,
          attachmentName,
          attachmentUrl,
        });
        showToast('Notice updated successfully.');
      } else {
        await createNotice({
          ...form,
          title: effectiveTitle,
          attachmentName,
          attachmentUrl,
          postedBy: user?.name || 'Administration',
        });
        showToast('Notice published to Digital Notice Board.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err?.message || 'Failed to save notice.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteNotice(deleteTarget.id);
      showToast('Notice deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err?.message || 'Failed to delete notice.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-campus-900">Manage Notices</h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish, edit, or remove announcements displayed on the Student Notice Board.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Notice
        </button>
      </div>

      <div className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search notices..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="input-field w-auto"
          aria-label="Filter notices by category"
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading notices..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No notices found" description="Create a new notice or clear filters." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Title</th>
                  <th className="table-header">Category</th>
                  <th className="table-header">Date</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((n) => (
                  <tr key={n.id}>
                    <td className="table-cell">
                      <p className="font-medium text-slate-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {n.description}
                      </p>
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      <StatusBadge value={n.category} />
                    </td>
                    <td className="table-cell whitespace-nowrap text-xs text-slate-500">
                      {formatDate(n.date)}
                    </td>
                    <td className="table-cell whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(n)}
                          className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label={`Edit ${n.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(n)}
                          className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          aria-label={`Delete ${n.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Notice' : 'Publish New Notice'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4" noValidate>
              {formError && <ErrorBanner message={formError} />}
              <div>
                <label htmlFor="n-title" className="label-text">
                  Notice Title
                </label>
                <input
                  id="n-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Auto-filled from attachment name if left blank"
                  className="input-field"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="n-cat" className="label-text">
                    Category
                  </label>
                  <select
                    id="n-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="n-date" className="label-text">
                    Date
                  </label>
                  <input
                    id="n-date"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="n-desc" className="label-text">
                  Description {file || form.attachmentName ? '(Optional with attachment)' : ''}
                </label>
                <textarea
                  id="n-desc"
                  rows={5}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="n-file" className="label-text">
                  Optional Attachment (PDF or Image)
                </label>
                <input
                  id="n-file"
                  type="file"
                  accept="application/pdf,.docx,image/*"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600"
                />
                {form.attachmentName && !file && (
                  <p className="mt-1 text-xs text-slate-500">Current: {form.attachmentName}</p>
                )}
              </div>
              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Notice"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Students will no longer see it on the Notice Board.`}
        confirmLabel="Delete Notice"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
