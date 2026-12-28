import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Paperclip, User, ExternalLink } from 'lucide-react';
import { getNoticeById } from '../services/campusStore';
import { formatDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';

export default function NoticeDetailsPage() {
  const { id } = useParams();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    getNoticeById(id)
      .then((data) => {
        if (!data) setError('This notice could not be found.');
        setNotice(data);
      })
      .catch((err) => setError(err?.message || 'Unable to load notice.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingState message="Loading notice details..." />;

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/notices"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-campus-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Notice Board
      </Link>

      {error && <ErrorBanner message={error} />}

      {notice && (
        <article className="card p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge value={notice.category} />
            {notice.isSample && (
              <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs text-amber-800">
                Sample Content
              </span>
            )}
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold text-campus-900 sm:text-3xl leading-tight">
            {notice.title}
          </h1>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-b border-slate-200 pb-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Published {formatDate(notice.date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              {notice.postedBy || 'Campus Administration'}
            </span>
          </div>

          <div className="mt-6 whitespace-pre-line text-sm sm:text-base leading-relaxed text-slate-700">
            {notice.description}
          </div>

          {notice.attachmentName && (
            <div className="mt-8 rounded-md border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <Paperclip className="h-4 w-4 text-campus-700" />
                <span className="font-medium">{notice.attachmentName}</span>
              </div>
              {notice.attachmentUrl ? (
                <a
                  href={notice.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary text-xs"
                >
                  Open Attachment
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-xs text-slate-500">
                  Demo record — configure Firebase Storage to attach downloadable files.
                </span>
              )}
            </div>
          )}
        </article>
      )}
    </div>
  );
}
