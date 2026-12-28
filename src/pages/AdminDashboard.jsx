import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  GraduationCap,
  SearchCheck,
  ShieldBan,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  getNotices,
  getEvents,
  getRegistrations,
  getLostFoundReports,
} from '../services/campusStore';
import { formatDate } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';

const ADMIN_SHORTCUTS = [
  { label: 'Create Teacher Account', desc: 'Provision faculty & assign subjects', to: '/admin/teachers', icon: UserPlus },
  { label: 'Manage Students', desc: 'Search, filter & edit student records', to: '/admin/students', icon: Users },
  { label: 'Class Teacher Management', desc: 'Assign branch/year/sem/division', to: '/admin/class-teachers', icon: GraduationCap },
  { label: 'Teacher Leave Requests', desc: 'Review & approve faculty leave', to: '/admin/teacher-leave', icon: CalendarCheck },
  { label: 'Suspension Management', desc: 'Student & teacher suspension control', to: '/admin/suspensions', icon: ShieldBan },
  { label: 'Manage Notices', desc: 'Publish official circulars', to: '/admin/notices', icon: Bell },
];

export default function AdminDashboard() {
  const [data, setData] = useState({
    notices: [],
    events: [],
    registrations: [],
    reports: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [notices, events, registrations, reports] = await Promise.all([
        getNotices(),
        getEvents(),
        getRegistrations(),
        getLostFoundReports(),
      ]);
      setData({ notices, events, registrations, reports });
    } catch (err) {
      setError(err?.message || 'Unable to load admin metrics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState message="Loading admin dashboard..." />;

  const openReports = data.reports.filter((r) => r.status === 'open').length;

  const stats = [
    { label: 'Total Notices', value: data.notices.length, icon: Bell, to: '/admin/notices', border: 'border-t-campus-800' },
    { label: 'Upcoming Events', value: data.events.length, icon: CalendarDays, to: '/admin/events', border: 'border-t-tealaccent-600' },
    { label: 'Event Registrations', value: data.registrations.length, icon: Users, to: '/admin/events', border: 'border-t-slate-400' },
    { label: 'Open Lost & Found', value: openReports, icon: SearchCheck, to: '/admin/lost-found', border: 'border-t-amber-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-campus-700">
            Administration Console
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-campus-900">
            Campus Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor announcements, event turnout, Lost &amp; Found reports, and institutional access.
          </p>
        </div>
        <Link to="/admin/teachers" className="btn-primary">
          <UserPlus className="h-4 w-4" />
          Create Teacher Account
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Summary Metric Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, to, border }) => (
          <Link key={label} to={to} className={`card-hover p-4 border-t-2 ${border}`}>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{label}</span>
              <Icon className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums text-campus-900">
              {value}
            </p>
          </Link>
        ))}
      </section>

      {/* Admin Shortcuts */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Administration Tools
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_SHORTCUTS.map(({ label, desc, to, icon: Icon }) => (
            <Link key={to} to={to} className="card-hover group flex items-center gap-3 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-campus-800">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-campus-800">
                  {label}
                </p>
                <p className="truncate text-xs text-slate-500">{desc}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-campus-700" />
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Registrations Table */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Recent Event Registrations</h2>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1 text-xs font-semibold text-campus-800 hover:underline"
          >
            View events <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {data.registrations.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            No registrations recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-header">Student</th>
                  <th className="table-header">Event</th>
                  <th className="table-header">Event Date</th>
                  <th className="table-header text-right">Roll Number</th>
                </tr>
              </thead>
              <tbody>
                {data.registrations.slice(0, 6).map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70">
                    <td className="table-cell font-medium text-slate-900">{reg.studentName}</td>
                    <td className="table-cell">{reg.eventName}</td>
                    <td className="table-cell text-xs text-slate-500">
                      {formatDate(reg.eventDate)}
                    </td>
                    <td className="table-cell text-right">
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {reg.rollNumber || 'Student'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
