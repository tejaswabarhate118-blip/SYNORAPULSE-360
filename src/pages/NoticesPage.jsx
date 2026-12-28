import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Paperclip, ArrowRight, Bell } from 'lucide-react';
import { getNotices } from '../services/campusStore';
import { formatDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

const CATEGORIES = ['All', 'Academic', 'Campus', 'Scholarship', 'Events', 'IT & Infrastructure'];

export default function NoticesPage() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setNotices(await getNotices());
    } catch (err) {
      setError(err?.message || 'Failed to load notices.');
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
      const matchCat = category === 'All' || n.category === category;
      const matchQuery =
        !q ||
        n.title?.toLowerCase().includes(q) ||
        n.description?.toLowerCase().includes(q) ||
        n.postedBy?.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [notices, search, category]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-campus-900">Digital Notice Board</h1>
        <p className="mt-1 text-sm text-slate-600">
          Official announcements, exam schedules, and campus circulars in one place.
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notices by title or keyword..."
            aria-label="Search notices"
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat
                  ? 'border-campus-800 bg-campus-800 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading notices..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notices found"
          description="Try clearing your search query or selecting a different category."
        />
      ) : (
        <div className="grid gap-4">
          {filtered.map((notice) => (
            <Link
              key={notice.id}
              to={`/notices/${notice.id}`}
              className="card group p-5 transition-colors hover:border-campus-400"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge value={notice.category} />
                  {notice.isSample && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      Sample
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {formatDate(notice.date)}
                </span>
              </div>
              <h2 className="mt-2.5 text-base font-semibold text-slate-900 group-hover:text-campus-800">
                {notice.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{notice.description}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span>Posted by {notice.postedBy || 'Administration'}</span>
                  {notice.attachmentName && (
                    <span className="inline-flex items-center gap-1 text-tealaccent-700 font-medium">
                      <Paperclip className="h-3.5 w-3.5" />
                      {notice.attachmentName}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-campus-800">
                  Read notice
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
