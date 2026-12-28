import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { getEventById, getRegistrations, registerForEvent } from '../services/campusStore';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatTime12, isPastDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';

export default function EventDetailsPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [regCount, setRegCount] = useState(0);
  const [myReg, setMyReg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const ev = await getEventById(id);
      if (!ev) {
        setError('Event not found.');
        setEvent(null);
        return;
      }
      setEvent(ev);
      if (user) {
        const myRegs = await getRegistrations({ eventId: id, userId: user.uid });
        setMyReg(myRegs[0] || null);
      }
      const allForEvent = await getRegistrations({ eventId: id }).catch(() => []);
      setRegCount(allForEvent.length);
    } catch (err) {
      setError(err?.message || 'Unable to load event details.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id, user?.uid]);

  async function handleRegister() {
    if (!user) {
      navigate('/login', { state: { from: `/events/${id}` } });
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await registerForEvent({ event, user });
      setMyReg(created);
      setRegCount((c) => c + 1);
      showToast(`Registration confirmed for ${event.name}.`);
    } catch (err) {
      setError(err?.message || 'Could not complete registration.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState message="Loading event details..." />;

  const deadlinePassed = event && isPastDate(event.registrationDeadline);
  const isFull = event && event.maxParticipants && regCount >= Number(event.maxParticipants);

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-campus-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </Link>

      {error && <ErrorBanner message={error} />}

      {event && (
        <div className="card overflow-hidden">
          {event.posterUrl && (
            <img
              src={event.posterUrl}
              alt={`${event.name} poster`}
              className="w-full max-h-72 object-cover border-b border-slate-200"
            />
          )}

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={event.category || 'Campus'} />
              {myReg && <StatusBadge value="resolved" label="Registered" />}
              {deadlinePassed && <StatusBadge value="lost" label="Deadline Passed" />}
            </div>

            <h1 className="mt-4 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
              {event.name}
            </h1>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-campus-700" />
                <span>{formatDate(event.date)}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-campus-700" />
                <span>{formatTime12(event.time)}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-campus-700" />
                <span>{event.venue}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 text-campus-700" />
                <span>{event.organiser}</span>
              </div>
              <div className="flex items-center gap-2.5 sm:col-span-2">
                <Users className="h-4 w-4 text-campus-700" />
                <span>
                  Capacity: <strong>{regCount}</strong> / {event.maxParticipants} registered ·
                  Registration deadline: <strong>{formatDate(event.registrationDeadline)}</strong>
                </span>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900">About this event</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {event.description}
              </p>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              {myReg ? (
                <div className="rounded-md border border-teal-200 bg-tealaccent-50 p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-tealaccent-700 mt-0.5 shrink-0" />
                  <div className="text-sm">
                    <p className="font-semibold text-teal-900">You are registered for this event</p>
                    <p className="mt-1 text-teal-800">
                      Reference ID: <code className="font-mono text-xs">{myReg.id}</code>
                    </p>
                    <p className="mt-0.5 text-xs text-teal-700">
                      Duplicate registrations are prevented automatically.
                    </p>
                  </div>
                </div>
              ) : isAdmin ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <span>Signed in as Admin. View registered participants in the Admin Console.</span>
                  <Link to="/admin/events" className="btn-secondary text-xs">
                    Manage Event
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    {user
                      ? `Registering as ${user.name} (${user.email})`
                      : 'Sign in with your campus account to register.'}
                  </div>
                  <button
                    type="button"
                    onClick={handleRegister}
                    disabled={submitting || deadlinePassed || isFull}
                    className="btn-primary px-5 py-2.5"
                  >
                    {submitting
                      ? 'Submitting...'
                      : deadlinePassed
                      ? 'Registration Closed'
                      : isFull
                      ? 'Event Full'
                      : 'Confirm Registration'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
