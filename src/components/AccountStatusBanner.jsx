import { AlertTriangle, Ban, CheckCircle2, Clock } from 'lucide-react';
import { formatDate } from '../utils/format';
import {
  getEffectiveSuspensionStatus,
  getSuspensionBadgeInfo,
} from '../utils/suspension';

export default function AccountStatusBanner({ user }) {
  const status = getEffectiveSuspensionStatus(user);
  const badge = getSuspensionBadgeInfo(status);

  if (status === 'suspended') {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-5 sm:p-6 text-red-900 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <Ban className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-red-900">
                Your account is suspended
              </h2>
              <p className="mt-0.5 text-sm text-red-800">
                Restricted actions such as submitting applications or creating reports are
                temporarily disabled. Please contact your campus administrator for assistance.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>

        <dl className="mt-4 grid gap-3 rounded-xl border border-red-200/70 bg-white/80 p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="font-semibold uppercase tracking-wide text-red-700">Reason</dt>
            <dd className="mt-0.5 text-sm font-medium text-slate-900">
              {user?.suspensionReason || 'Policy violation / Administrative hold'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-red-700">Start Date</dt>
            <dd className="mt-0.5 text-sm font-medium text-slate-900">
              {user?.suspensionStartDate ? formatDate(user.suspensionStartDate) : '—'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-red-700">End Date</dt>
            <dd className="mt-0.5 text-sm font-medium text-slate-900">
              {user?.suspensionEndDate ? formatDate(user.suspensionEndDate) : '—'}
            </dd>
          </div>
        </dl>

        {user?.suspensionAdminRemark && (
          <p className="mt-3 rounded-lg border border-red-200/70 bg-white/80 px-4 py-2.5 text-xs text-slate-700">
            <strong className="text-red-900">Admin Remarks:</strong>{' '}
            {user.suspensionAdminRemark}
          </p>
        )}
      </section>
    );
  }

  if (status === 'scheduled') {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">Account Suspension Scheduled</h2>
              <p className="mt-0.5 text-xs text-amber-800">
                Reason: <strong>{user?.suspensionReason || 'Administrative hold'}</strong> ·
                Effective {formatDate(user?.suspensionStartDate)} to{' '}
                {formatDate(user?.suspensionEndDate)}.
              </p>
              {user?.suspensionAdminRemark && (
                <p className="mt-1 text-xs text-amber-800">
                  Remarks: {user.suspensionAdminRemark}
                </p>
              )}
            </div>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>
      </section>
    );
  }

  if (status === 'expired') {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Your previous suspension ended on <strong>{formatDate(user?.suspensionEndDate)}</strong>.
          Contact your administrator if you have questions.
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      </section>
    );
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
      <span className="inline-flex items-center gap-2 font-medium">
        <CheckCircle2 className="h-4 w-4 text-tealaccent-600" aria-hidden="true" />
        Account Status: <strong className="text-campus-900">Active</strong>
      </span>
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
      >
        {badge.label}
      </span>
    </div>
  );
}
