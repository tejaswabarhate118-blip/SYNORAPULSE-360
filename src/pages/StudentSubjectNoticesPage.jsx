import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSubjectNotices } from '../services/campusStore';
import { normalizeDepartment } from '../utils/departments';
import { formatDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function StudentSubjectNoticesPage() {
  const { user } = useAuth();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const all = await getSubjectNotices();
        const studentDept = normalizeDepartment(user?.department);
        const matching = all.filter((n) => {
          if (n.department && studentDept && normalizeDepartment(n.department) !== studentDept) {
            return false;
          }
          return true;
        });
        setNotices(matching);
      } catch (err) {
        setError(err?.message || 'Unable to load subject notices.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user?.department]);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Student Academics
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Subject Notices
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Subject-specific announcements posted by faculty for your department.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState message="Loading subject notices..." />
      ) : notices.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No subject notices right now"
          description="Announcements for your department subjects will appear here."
        />
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <article key={n.id} className="card p-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value="Subject-Specific" />
                <span className="rounded bg-campus-50 px-2 py-0.5 text-[11px] font-semibold text-campus-800">
                  {n.subject}
                </span>
                <span className="text-xs text-slate-500">
                  {[n.engineeringYear, n.semester].filter(Boolean).join(' · ')}
                </span>
                <span className="text-xs text-slate-400">· {formatDate(n.date)}</span>
              </div>
              <h2 className="text-base font-bold text-slate-900">{n.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{n.description}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                <span>Posted by {n.createdByName || 'Faculty'}</span>
                {n.attachmentUrl && (
                  <a
                    href={n.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-tealaccent-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {n.attachmentName || 'View Attachment'}
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
