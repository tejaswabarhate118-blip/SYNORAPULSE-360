import { useEffect, useState } from 'react';
import { CalendarDays, Loader2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createEvent, deleteEvent, getEvents, updateEvent, uploadFile } from '../services/campusStore';
import { formatDate, formatTime12 } from '../utils/format';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const CATEGORIES = ['Campus', 'Workshop', 'Hackathon', 'Sports', 'Career', 'Academic'];
const EMPTY = {
  name: '',
  description: '',
  date: '',
  time: '10:00',
  venue: '',
  organiser: '',
  registrationDeadline: '',
  maxParticipants: '100',
  category: 'Workshop',
  posterUrl: '',
};

export default function TeacherEventsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suspended = isCurrentlySuspended(user);

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  const [form, setForm] = useState({ ...EMPTY, organiser: user?.name || '' });
  const [posterFile, setPosterFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadEvents() {
    setLoading(true);
    setLoadErr('');
    try {
      const all = await getEvents();
      setEvents(all.filter((e) => e.createdBy === user.uid));
    } catch (err) {
      setLoadErr(err?.message || 'Unable to load your events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, [user.uid]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormErr('');
    if (!form.name.trim() || !form.date || !form.venue.trim() || !form.description.trim()) {
      setFormErr('Event title, description, date, and venue are required.');
      return;
    }
    setSaving(true);
    try {
      let posterUrl = form.posterUrl;
      if (posterFile) {
        const up = await uploadFile(posterFile, 'events');
        posterUrl = up.url || posterUrl;
      }
      const payload = {
        ...form,
        posterUrl,
        organiser: form.organiser || user?.name || 'Faculty',
        registrationDeadline: form.registrationDeadline || form.date,
        createdBy: user.uid,
        createdByName: user.name || user.email || '',
        createdByRole: 'teacher',
      };
      if (editingId) {
        await updateEvent(editingId, payload);
        showToast('Event updated.');
      } else {
        await createEvent(payload);
        showToast('Event published to students.');
      }
      setEditingId(null);
      setForm({ ...EMPTY, organiser: user?.name || '' });
      setPosterFile(null);
      await loadEvents();
    } catch (err) {
      setFormErr(err?.message || 'Could not save event.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(ev) {
    setEditingId(ev.id);
    setForm({
      name: ev.name || '',
      description: ev.description || '',
      date: ev.date || '',
      time: ev.time || '10:00',
      venue: ev.venue || '',
      organiser: ev.organiser || user?.name || '',
      registrationDeadline: ev.registrationDeadline || '',
      maxParticipants: String(ev.maxParticipants || 50),
      category: ev.category || 'Workshop',
      posterUrl: ev.posterUrl || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEvent(deleteTarget.id);
      showToast('Event deleted.');
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      showToast(err?.message || 'Could not delete event.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
          Teacher Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
          Event Manager
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create and manage your own campus events. Published events appear immediately for students.
        </p>
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      <section className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-campus-900">
            {editingId ? 'Edit Event' : 'Create Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({ ...EMPTY, organiser: user?.name || '' });
              }}
              className="btn-secondary text-xs"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {formErr && <ErrorBanner message={formErr} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Event Title *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Data Structures Hands-on Lab"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Description *</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field resize-y"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="label-text">Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Time</label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Venue *</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Auditorium / Lab"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Capacity</label>
              <input
                type="number"
                min="1"
                value={form.maxParticipants}
                onChange={(e) => setForm({ ...form, maxParticipants: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="btn-secondary text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {posterFile ? posterFile.name : 'Upload Poster (Optional)'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
              />
            </label>
            <button
              type="submit"
              disabled={saving || suspended}
              className="btn-primary px-6 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {editingId ? 'Save Changes' : 'Publish Event'}
            </button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-campus-900">
            My Created Events ({events.length})
          </h2>
        </div>
        {loading ? (
          <div className="p-6"><LoadingState message="Loading your events..." /></div>
        ) : loadErr ? (
          <div className="p-5"><ErrorBanner message={loadErr} onRetry={loadEvents} /></div>
        ) : events.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title="No events created yet"
              description="Events you publish will appear here and in the student Events directory."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {events.map((ev) => (
              <li key={ev.id} className="p-5 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <StatusBadge value={ev.category || 'Campus'} />
                    <span className="text-xs font-medium text-tealaccent-700">
                      {formatDate(ev.date)} · {formatTime12(ev.time)}
                    </span>
                    <span className="text-xs text-slate-500">{ev.venue}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{ev.name}</p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{ev.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(ev)}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        message={`Permanently remove "${deleteTarget?.name}" from campus events?`}
        confirmLabel="Delete Event"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
