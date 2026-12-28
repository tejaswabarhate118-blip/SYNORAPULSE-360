import { useEffect, useMemo, useState } from 'react';
import { Search, CheckCircle2, Trash2 } from 'lucide-react';
import {
  getLostFoundReports,
  updateLostFoundStatus,
  deleteLostFoundReport,
} from '../services/campusStore';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const PAGE_SIZE = 6;

export default function AdminLostFoundPage() {
  const { showToast } = useToast();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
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
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const okType = typeFilter === 'all' || r.type === typeFilter;
      const okStatus = statusFilter === 'all' || r.status === statusFilter;
      const okQ =
        !q ||
        r.itemName?.toLowerCase().includes(q) ||
        r.location?.toLowerCase().includes(q) ||
        r.reporterName?.toLowerCase().includes(q);
      return okType && okStatus && okQ;
    });
  }, [reports, search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function toggleStatus(rep) {
    const next = rep.status === 'open' ? 'resolved' : 'open';
    try {
      await updateLostFoundStatus(rep.id, next);
      setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: next } : r)));
      showToast(`Report marked as ${next}.`);
    } catch (err) {
      showToast(err?.message || 'Failed to update status.', 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteLostFoundReport(deleteTarget.id);
      showToast('Report deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err?.message || 'Failed to delete report.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-campus-900">
          Review Lost &amp; Found Reports
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Verify listings, update resolution status, and remove duplicate or inappropriate reports.
        </p>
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
            placeholder="Search items, locations, or reporters..."
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto text-xs"
            aria-label="Filter by type"
          >
            <option value="all">All types</option>
            <option value="lost">Lost</option>
            <option value="found">Found</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto text-xs"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading reports..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No reports found" description="No Lost & Found entries match your filters." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Item</th>
                  <th className="table-header">Type</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Date</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((rep) => (
                  <tr key={rep.id}>
                    <td className="table-cell">
                      <p className="font-medium text-slate-900">{rep.itemName}</p>
                      <p className="text-xs text-slate-500">
                        {rep.location} · By {rep.reporterName || 'Student'}
                      </p>
                    </td>
                    <td className="table-cell">
                      <StatusBadge value={rep.type} />
                    </td>
                    <td className="table-cell">
                      <StatusBadge value={rep.status} />
                    </td>
                    <td className="table-cell whitespace-nowrap text-xs text-slate-500">
                      {formatDate(rep.date)}
                    </td>
                    <td className="table-cell whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleStatus(rep)}
                          className="inline-flex items-center gap-1 rounded border border-teal-200 bg-tealaccent-50 px-2.5 py-1 text-xs font-medium text-tealaccent-800 hover:bg-teal-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {rep.status === 'open' ? 'Resolve' : 'Reopen'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rep)}
                          className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          aria-label={`Delete ${rep.itemName}`}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lost & Found Report"
        message={`Are you sure you want to delete "${deleteTarget?.itemName}"?`}
        confirmLabel="Delete Report"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
