import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  PlusCircle,
  MapPin,
  Calendar,
  CheckCircle2,
  GitCompareArrows,
  SearchCheck,
} from 'lucide-react';
import { getLostFoundReports, updateLostFoundStatus } from '../services/campusStore';
import { findPossibleMatches } from '../utils/matching';
import { formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

export default function LostFoundPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || 'all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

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

  function changeTypeFilter(val) {
    setTypeFilter(val);
    if (val === 'all') searchParams.delete('type');
    else searchParams.set('type', val);
    setSearchParams(searchParams, { replace: true });
  }

  async function handleResolve(report) {
    setBusyId(report.id);
    try {
      await updateLostFoundStatus(report.id, 'resolved');
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: 'resolved' } : r))
      );
      showToast('Report marked as resolved.');
    } catch (err) {
      showToast(err?.message || 'Could not update report status.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const matchType = typeFilter === 'all' || r.type === typeFilter;
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchQ =
        !q ||
        r.itemName?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.location?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q);
      return matchType && matchStatus && matchQ;
    });
  }, [reports, search, typeFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-campus-900">Smart Lost &amp; Found</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse campus lost and found listings. Private phone numbers are never displayed
            publicly.
          </p>
        </div>
        <Link to="/lost-found/new" className="btn-primary">
          <PlusCircle className="h-4 w-4" />
          Report Lost or Found Item
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item name, location, or description..."
            aria-label="Search lost and found reports"
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'lost', 'found'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeTypeFilter(t)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize ${
                typeFilter === t
                  ? 'border-campus-800 bg-campus-800 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t === 'all' ? 'All Reports' : t}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="input-field py-1.5 text-xs w-auto"
          >
            <option value="all">All statuses</option>
            <option value="open">Open only</option>
            <option value="resolved">Resolved only</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading Lost & Found reports..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchCheck}
          title="No reports match your filters"
          description="Try broadening your search or submit a new report."
          action={
            <Link to="/lost-found/new" className="btn-primary">
              Create Report
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((rep) => {
            const possibleMatches = rep.status === 'open' ? findPossibleMatches(rep, reports) : [];
            const canResolve =
              rep.status === 'open' && (rep.createdBy === user?.uid || isAdmin);

            return (
              <article key={rep.id} className="card flex flex-col p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <StatusBadge value={rep.type} />
                    <StatusBadge value={rep.status} />
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
                      {rep.category}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">{formatDate(rep.date)}</span>
                </div>

                <div className="mt-3 flex gap-4">
                  {rep.photoUrl && (
                    <img
                      src={rep.photoUrl}
                      alt={rep.itemName}
                      className="h-20 w-20 shrink-0 rounded-md border border-slate-200 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900">{rep.itemName}</h2>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{rep.description}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {rep.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(rep.date)}
                  </span>
                </div>

                <div className="mt-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <strong className="text-slate-800">Contact / Pickup:</strong> {rep.contactMethod}
                </div>

                {/* Possible Match Suggestions */}
                {possibleMatches.length > 0 && (
                  <div className="mt-3 rounded-md border border-teal-200 bg-tealaccent-50 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-tealaccent-800">
                      <GitCompareArrows className="h-3.5 w-3.5" />
                      Possible Match Suggestion (not confirmed)
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {possibleMatches.map(({ report: m, score, reasons }) => (
                        <li
                          key={m.id}
                          className="rounded border border-teal-100 bg-white px-2.5 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 truncate">
                              {m.itemName}
                            </span>
                            <span className="font-mono text-[11px] font-medium text-tealaccent-700 shrink-0">
                              {score}% clue overlap
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-500">
                            {m.location} · {reasons.join(' · ')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {canResolve && (
                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleResolve(rep)}
                      className="btn-teal py-1.5 px-3 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {busyId === rep.id ? 'Updating...' : 'Mark as Resolved'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
