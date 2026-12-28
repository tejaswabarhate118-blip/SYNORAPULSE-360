import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CalendarDays, Clock, MapPin, Users, ArrowRight } from 'lucide-react';
import { getEvents, getRegistrations } from '../services/campusStore';
import { formatDate, formatTime12 } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

const CATEGORIES = ['All', 'Hackathon', 'Workshop', 'Sports', 'Career', 'Campus'];

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [evList, regList] = await Promise.all([
        getEvents(),
        getRegistrations({ userId: user?.uid }).catch(() => []),
      ]);
      setEvents(evList);
      setRegistrations(regList);
    } catch (err) {
      setError(err?.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [user?.uid]);

  const registeredEventIds = useMemo(
    () => new Set(registrations.map((r) => r.eventId)),
    [registrations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const matchCat = category === 'All' || ev.category === category;
      const matchQ =
        !q ||
        ev.name?.toLowerCase().includes(q) ||
        ev.venue?.toLowerCase().includes(q) ||
        ev.organiser?.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [events, search, category]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-campus-900">Campus Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse upcoming workshops, hackathons, sports tournaments, and career sessions.
        </p>
      </div>

      <div className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by name, venue, or organiser..."
            aria-label="Search events"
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
        <LoadingState message="Loading campus events..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events match your filters"
          description="Check back soon or clear your search filter to see all scheduled events."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((ev) => {
            const isRegistered = registeredEventIds.has(ev.id);
            return (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="card group flex flex-col overflow-hidden transition-colors hover:border-campus-400"
              >
                {ev.posterUrl ? (
                  <img
                    src={ev.posterUrl}
                    alt={`${ev.name} poster`}
                    className="h-40 w-full object-cover border-b border-slate-200"
                  />
                ) : (
                  <div className="flex h-20 items-center justify-between border-b border-slate-200 bg-campus-50 px-5">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-campus-700">
                      {formatDate(ev.date)}
                    </span>
                    <div className="flex items-center gap-2">
                      {isRegistered && <StatusBadge value="resolved" label="Registered" />}
                      <StatusBadge value={ev.category || 'Campus'} />
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-base font-semibold text-slate-900 group-hover:text-campus-800">
                    {ev.name}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{ev.description}</p>

                  <div className="mt-4 grid gap-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDate(ev.date)} at {formatTime12(ev.time)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {ev.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Max {ev.maxParticipants} participants · Organised by {ev.organiser}
                    </span>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-500">
                      Deadline: <strong className="text-slate-700">{formatDate(ev.registrationDeadline)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-campus-800">
                      {isRegistered ? 'View ticket' : 'View & register'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
