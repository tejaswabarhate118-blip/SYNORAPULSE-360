import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Users, X } from 'lucide-react';
import {
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  getRegistrations,
  uploadFile,
} from '../services/campusStore';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateTime, formatTime12 } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const CATEGORIES = ['Hackathon', 'Workshop', 'Sports', 'Career', 'Campus'];
const PAGE_SIZE = 6;

const EMPTY_FORM = {
  name: '',
  description: '',
  date: new Date().toISOString().slice(0, 10),
  time: '10:00',
  venue: '',
  organiser: '',
  registrationDeadline: new Date().toISOString().slice(0, 10),
  maxParticipants: 100,
  category: 'Workshop',
  posterUrl: '',
};

export default function AdminEventsPage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [posterFile, setPosterFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [viewRegsEvent, setViewRegsEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [ev, regs] = await Promise.all([getEvents(), getRegistrations()]);
      setEvents(ev);
      setRegistrations(regs);
    } catch (err) {
      setError(err?.message || 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const regCounts = useMemo(() => {
    const map = {};
    for (const r of registrations) {
      map[r.eventId] = (map[r.eventId] || 0) + 1;
    }
    return map;
  }, [registrations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter(
      (ev) =>
        !q ||
        ev.name?.toLowerCase().includes(q) ||
        ev.venue?.toLowerCase().includes(q) ||
        ev.organiser?.toLowerCase().includes(q)
    );
  }, [events, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPosterFile(null);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(ev) {
    setEditingId(ev.id);
    setForm({
      name: ev.name || '',
      description: ev.description || '',
      date: ev.date || '',
      time: ev.time || '10:00',
      venue: ev.venue || '',
      organiser: ev.organiser || '',
      registrationDeadline: ev.registrationDeadline || ev.date || '',
      maxParticipants: ev.maxParticipants || 100,
      category: ev.category || 'Workshop',
      posterUrl: ev.posterUrl || '',
    });
    setPosterFile(null);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim() || !form.venue.trim() || !form.date || !form.organiser.trim()) {
      setFormError('Event name, date, venue, and organiser are required.');
      return;
    }
    setSaving(true);
    try {
      let posterUrl = form.posterUrl;
      if (posterFile) {
        const up = await uploadFile(posterFile, 'events');
        posterUrl = up.url;
      }
      if (editingId) {
        await updateEvent(editingId, { ...form, posterUrl });
        showToast('Event updated successfully.');
      } else {
        await createEvent({ ...form, posterUrl });
        showToast('Event created successfully.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err?.message || 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEvent(deleteTarget.id);
      showToast('Event deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err?.message || 'Could not delete event.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const eventRegs = viewRegsEvent
    ? registrations.filter((r) => r.eventId === viewRegsEvent.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-campus-900">Manage Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create or edit campus events and inspect student registrations.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Event
        </button>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search events by name, venue, or organiser..."
            className="input-field pl-9"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading events..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No events found" description="Create a new event to get started." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Event</th>
                  <th className="table-header">Date &amp; Time</th>
                  <th className="table-header">Registrations</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((ev) => (
                  <tr key={ev.id}>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{ev.name}</span>
                        <StatusBadge value={ev.category || 'Campus'} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {ev.venue} · {ev.organiser}
                      </p>
                    </td>
                    <td className="table-cell whitespace-nowrap text-xs text-slate-600">
                      {formatDate(ev.date)} · {formatTime12(ev.time)}
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setViewRegsEvent(ev)}
                        className="inline-flex items-center gap-1.5 rounded border border-campus-200 bg-campus-50 px-2.5 py-1 text-xs font-medium text-campus-800 hover:bg-campus-100"
                      >
                        <Users className="h-3.5 w-3.5" />
                        {regCounts[ev.id] || 0} / {ev.maxParticipants}
                      </button>
                    </td>
                    <td className="table-cell whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label={`Edit ${ev.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          aria-label={`Delete ${ev.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Event Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Event' : 'Create New Event'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && <ErrorBanner message={formError} />}
              <div>
                <label htmlFor="ev-name" className="label-text">
                  Event Name
                </label>
                <input
                  id="ev-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ev-cat" className="label-text">
                    Category
                  </label>
                  <select
                    id="ev-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-max" className="label-text">
                    Max Participants
                  </label>
                  <input
                    id="ev-max"
                    type="number"
                    min="1"
                    required
                    value={form.maxParticipants}
                    onChange={(e) => setForm({ ...form, maxParticipants: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ev-date" className="label-text">
                    Event Date
                  </label>
                  <input
                    id="ev-date"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="ev-time" className="label-text">
                    Start Time
                  </label>
                  <input
                    id="ev-time"
                    type="time"
                    required
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="ev-deadline" className="label-text">
                    Reg. Deadline
                  </label>
                  <input
                    id="ev-deadline"
                    type="date"
                    required
                    value={form.registrationDeadline}
                    onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ev-venue" className="label-text">
                    Venue
                  </label>
                  <input
                    id="ev-venue"
                    type="text"
                    required
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="ev-org" className="label-text">
                    Organiser
                  </label>
                  <input
                    id="ev-org"
                    type="text"
                    required
                    value={form.organiser}
                    onChange={(e) => setForm({ ...form, organiser: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ev-desc" className="label-text">
                  Description
                </label>
                <textarea
                  id="ev-desc"
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="ev-poster" className="label-text">
                  Optional Poster Image
                </label>
                <input
                  id="ev-poster"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Registered Students Modal */}
      {viewRegsEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Registered Students ({eventRegs.length})
                </h2>
                <p className="text-xs text-slate-500">{viewRegsEvent.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewRegsEvent(null)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close registrations list"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto flex-1">
              {eventRegs.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  No students have registered for this event yet.
                </p>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="table-header">Student</th>
                      <th className="table-header">Roll ID</th>
                      <th className="table-header">Registered At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventRegs.map((r) => (
                      <tr key={r.id}>
                        <td className="table-cell">
                          <p className="font-medium text-slate-900">{r.studentName}</p>
                          <p className="text-xs text-slate-500">{r.studentEmail}</p>
                        </td>
                        <td className="table-cell font-mono text-xs">{r.rollNumber || '—'}</td>
                        <td className="table-cell text-xs text-slate-500">
                          {formatDateTime(r.registeredAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Existing registrations will remain archived for audit purposes.`}
        confirmLabel="Delete Event"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
