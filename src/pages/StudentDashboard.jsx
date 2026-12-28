import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Compass,
  FileSearch,
  MapPin,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getNotices,
  getEvents,
  getRegistrations,
  getLostFoundReports,
} from '../services/campusStore';
import { formatDate, formatTime12 } from '../utils/format';
import { normalizeDepartment } from '../utils/departments';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import AccountStatusBanner from '../components/AccountStatusBanner';

const QUICK_ACTIONS = [
  { label: 'Smart PYQ Analyzer', to: '/pyq-analyzer', icon: FileSearch, desc: 'Analyze question papers' },
  { label: 'Career Guidance', to: '/career-guidance', icon: Compass, desc: 'Personalized roadmap' },
  { label: 'My Marks', to: '/my-marks', icon: ClipboardCheck, desc: 'Mid-Sem & Class Test' },
  { label: 'Leave Application', to: '/leave', icon: CalendarCheck, desc: 'Submit & track leave' },
  { label: 'Browse Events', to: '/events', icon: CalendarDays, desc: 'Workshops & programs' },
  { label: 'Report Lost Item', to: '/lost-found/new?type=lost', icon: PlusCircle, desc: 'Log missing belonging' },
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [notices, setNotices] = useState([]);
  const [events, setEvents] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [n, e, r, lf] = await Promise.all([
        getNotices(),
        getEvents(),
        getRegistrations({ userId: user.uid }),
        getLostFoundReports(),
      ]);
      setNotices(n.slice(0, 4));
      setEvents(e.slice(0, 3));
      setMyRegistrations(r.slice(0, 4));
      setMyReports(lf.filter((item) => item.createdBy === user.uid).slice(0, 4));
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [user.uid]);

  if (loading) return <LoadingState message="Loading your campus dashboard..." />;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
            Student Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-3xl">
            Welcome back, {user?.name?.split(' ')[0] || 'Student'}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#334155]">
            {normalizeDepartment(user?.department) || 'Campus Member'}
            {` · Division: ${user?.division || 'Not assigned'}`}
            {user?.year ? ` · ${user.year}` : ''}
            {user?.rollNumber ? ` · ID: ${user.rollNumber}` : ''}
          </p>
        </div>
        <Link
          to="/pyq-analyzer"
          className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
        >
          <FileSearch className="h-4 w-4" />
          Open PYQ Analyzer
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      <AccountStatusBanner user={user} />

      {/* Metric Summary Row (Real Data Only) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/notices" className="card-hover p-4 border-t-2 border-t-campus-800">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Recent Notices</span>
            <Bell className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-campus-900">
            {notices.length}
          </p>
        </Link>
        <Link to="/events" className="card-hover p-4 border-t-2 border-t-tealaccent-600">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Upcoming Events</span>
            <CalendarDays className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-campus-900">
            {events.length}
          </p>
        </Link>
        <Link to="/events" className="card-hover p-4 border-t-2 border-t-slate-400">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Registrations</span>
            <ClipboardCheck className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-campus-900">
            {myRegistrations.length}
          </p>
        </Link>
        <Link to="/lost-found" className="card-hover p-4 border-t-2 border-t-slate-400">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My L&amp;F Reports</span>
            <PlusCircle className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-campus-900">
            {myReports.length}
          </p>
        </Link>
      </section>

      {/* Quick Actions */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Quick Actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACTIONS.map(({ label, to, icon: Icon, desc }) => (
            <Link key={label} to={to} className="card-hover group flex items-center gap-3 p-4">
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

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Recent Notices</h2>
            <Link to="/notices" className="text-xs font-semibold text-campus-800 hover:underline">
              View all
            </Link>
          </div>
          {notices.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No notices published yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notices.map((notice) => (
                <li key={notice.id}>
                  <Link
                    to={`/notices/${notice.id}`}
                    className="block px-5 py-3.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <StatusBadge value={notice.category} />
                      <span className="text-xs text-slate-500">{formatDate(notice.date)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{notice.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card lg:col-span-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Events</h2>
            <Link to="/events" className="text-xs font-semibold text-campus-800 hover:underline">
              Browse all
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              No upcoming events scheduled.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {events.map((ev) => (
                <li key={ev.id}>
                  <Link
                    to={`/events/${ev.id}`}
                    className="block px-5 py-3.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusBadge value={ev.category || 'Campus'} />
                      <span className="text-xs font-medium text-tealaccent-700">
                        {formatDate(ev.date)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{ev.name}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {formatTime12(ev.time)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {ev.venue}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Personal Activity */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">My Event Registrations</h2>
            <Link to="/events" className="text-xs font-medium text-campus-800 hover:underline">
              Find events
            </Link>
          </div>
          {myRegistrations.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              You have not registered for any events yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {myRegistrations.map((reg) => (
                <li
                  key={reg.id}
                  className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/events/${reg.eventId}`}
                      className="font-medium text-slate-900 hover:text-campus-800 truncate block"
                    >
                      {reg.eventName}
                    </Link>
                    <span className="text-xs text-slate-500">{formatDate(reg.eventDate)}</span>
                  </div>
                  <StatusBadge value="resolved" label="Registered" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">My Lost &amp; Found Reports</h2>
            <Link to="/lost-found/new" className="text-xs font-medium text-campus-800 hover:underline">
              Create report
            </Link>
          </div>
          {myReports.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No Lost &amp; Found reports submitted by your account yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {myReports.map((rep) => (
                <li
                  key={rep.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{rep.itemName}</p>
                    <span className="text-xs text-slate-500">
                      {rep.location} · {formatDate(rep.date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge value={rep.type} />
                    <StatusBadge value={rep.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
