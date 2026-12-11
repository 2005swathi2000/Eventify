import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, PlusCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { eventsApi, extractApiErrorMessage } from '../services/api';
import type { EventFormPayload, EventItem } from '../types';
import {
  formatCurrency,
  formatEventDate,
  toLocalDateTimeInputValue,
} from '../utils/formatters';

interface EventFormState {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description: string;
  event_datetime: string;
  ticket_price: string;
  available_seats: string;
}

const EMPTY_FORM: EventFormState = {
  event_code: '',
  name: '',
  venue: '',
  category: 'Technology',
  description: '',
  event_datetime: '',
  ticket_price: '',
  available_seats: '',
};

export const AdminDashboardPage: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [includePast, setIncludePast] = useState(true);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<number | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await eventsApi.list(includePast);
      setEvents(data);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Failed to load events.'),
      });
    } finally {
      setLoading(false);
    }
  }, [includePast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const validateForm = (): EventFormPayload | null => {
    if (
      !form.event_code.trim() ||
      !form.name.trim() ||
      !form.venue.trim() ||
      !form.category.trim() ||
      !form.description.trim() ||
      !form.event_datetime
    ) {
      setFeedback({ variant: 'error', message: 'All event fields are required.' });
      return null;
    }

    const price = Number(form.ticket_price);
    if (Number.isNaN(price) || price < 0) {
      setFeedback({ variant: 'error', message: 'Ticket price must be 0 or greater.' });
      return null;
    }

    const seats = Number(form.available_seats);
    if (!Number.isInteger(seats) || seats < 0) {
      setFeedback({ variant: 'error', message: 'Available seats must be a non-negative whole number.' });
      return null;
    }

    const parsedDate = new Date(form.event_datetime);
    if (Number.isNaN(parsedDate.getTime())) {
      setFeedback({ variant: 'error', message: 'Please provide a valid event date and time.' });
      return null;
    }

    return {
      event_code: form.event_code.trim().toUpperCase(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      event_datetime: parsedDate.toISOString(),
      ticket_price: price,
      available_seats: seats,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = validateForm();
    if (!payload) return;

    setFormSubmitting(true);
    try {
      if (editingId !== null) {
        const updated = await eventsApi.update(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        setFeedback({
          variant: 'success',
          message: `Updated event "${updated.name}" (${updated.event_code}).`,
        });
        setEditingId(null);
      } else {
        const created = await eventsApi.create(payload);
        setEvents((prev) => [...prev, created]);
        setFeedback({
          variant: 'success',
          message: `Created event "${created.name}" (${created.event_code}).`,
        });
      }
      setForm(EMPTY_FORM);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Failed to save event.'),
      });
    } finally {
      setFormSubmitting(false);
    }
  };

  const startEditing = (ev: EventItem) => {
    setFeedback(null);
    setEditingId(ev.id);
    setForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      description: ev.description,
      event_datetime: toLocalDateTimeInputValue(ev.event_datetime),
      ticket_price: String(ev.ticket_price),
      available_seats: String(ev.available_seats),
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
  };

  const handleDelete = async (ev: EventItem) => {
    setFeedback(null);
    try {
      await eventsApi.remove(ev.id);
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      if (editingId === ev.id) {
        cancelEditing();
      }
      setFeedback({ variant: 'success', message: `Deleted event "${ev.name}".` });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Failed to delete event.'),
      });
    }
  };

  const handleAddSeats = async (ev: EventItem) => {
    setFeedback(null);
    const raw = seatInputs[ev.id] ?? '';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setFeedback({ variant: 'error', message: 'Please enter a whole number of seats (>= 1).' });
      return;
    }
    setAddingSeatsId(ev.id);
    try {
      const updated = await eventsApi.addSeats(ev.id, seats);
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? updated : item)));
      setSeatInputs((prev) => ({ ...prev, [ev.id]: '' }));
      setFeedback({
        variant: 'success',
        message: `Added ${seats} seats to "${updated.name}". Remaining: ${updated.available_seats}.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Failed to add seats.'),
      });
    } finally {
      setAddingSeatsId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Administrator Console
          </div>
          <h1 className="mt-1 text-3xl font-extrabold text-white">Event Management</h1>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-navy-900 px-3.5 py-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={includePast}
            onChange={(e) => setIncludePast(e.target.checked)}
            className="h-4 w-4 rounded border-slate-600 text-violet-600 focus:ring-violet-500"
          />
          Show past events
        </label>
      </div>

      {feedback && <StatusAlert variant={feedback.variant} message={feedback.message} />}

      {/* Create / Edit Event Form */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8" aria-label="Event form">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <PlusCircle className="h-5 w-5 text-violet-400" aria-hidden="true" />
            {editingId !== null ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={cancelEditing}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" noValidate>
          <div>
            <label htmlFor="admin-code" className="mb-1 block text-xs font-medium text-slate-300">
              Event Code
            </label>
            <input
              id="admin-code"
              type="text"
              value={form.event_code}
              onChange={(e) => setForm({ ...form, event_code: e.target.value })}
              placeholder="EVT-CONF-2027"
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="mb-1 block text-xs font-medium text-slate-300">
              Event Name
            </label>
            <input
              id="admin-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Engineering Craft Summit"
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="mb-1 block text-xs font-medium text-slate-300">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Grand Convention Hall"
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-category" className="mb-1 block text-xs font-medium text-slate-300">
              Category
            </label>
            <input
              id="admin-category"
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Technology"
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-datetime" className="mb-1 block text-xs font-medium text-slate-300">
              Date & Time
            </label>
            <input
              id="admin-datetime"
              type="datetime-local"
              value={form.event_datetime}
              onChange={(e) => setForm({ ...form, event_datetime: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-price" className="mb-1 block text-xs font-medium text-slate-300">
                Ticket Price ($)
              </label>
              <input
                id="admin-price"
                type="number"
                min="0"
                step="0.01"
                value={form.ticket_price}
                onChange={(e) => setForm({ ...form, ticket_price: e.target.value })}
                placeholder="49.00"
                className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-seats" className="mb-1 block text-xs font-medium text-slate-300">
                Available Seats
              </label>
              <input
                id="admin-seats"
                type="number"
                min="0"
                step="1"
                value={form.available_seats}
                onChange={(e) => setForm({ ...form, available_seats: e.target.value })}
                placeholder="100"
                className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label htmlFor="admin-desc" className="mb-1 block text-xs font-medium text-slate-300">
              Description
            </label>
            <textarea
              id="admin-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the event schedule, speakers, and highlights..."
              className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end md:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={formSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 disabled:opacity-60"
            >
              {formSubmitting
                ? 'Saving...'
                : editingId !== null
                ? 'Save Event Changes'
                : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      {/* Events Management Table / Cards */}
      <section aria-label="Manage events">
        <h2 className="mb-4 text-xl font-bold text-white">All Managed Events ({events.length})</h2>
        {loading ? (
          <LoadingSpinner label="Loading managed events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No events found"
            description="Use the form above to publish your first event."
          />
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="glass-panel flex flex-col justify-between gap-5 rounded-2xl p-5 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-md bg-violet-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-violet-200">
                      {ev.event_code}
                    </span>
                    <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
                      {ev.category}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{ev.name}</h3>
                  <p className="text-sm text-slate-400">
                    {ev.venue} · {formatEventDate(ev.event_datetime)}
                  </p>
                  <p className="text-sm text-slate-300">
                    Price: <strong className="text-white">{formatCurrency(ev.ticket_price)}</strong> ·
                    Seats:{' '}
                    <strong className={ev.available_seats === 0 ? 'text-rose-400' : 'text-emerald-300'}>
                      {ev.available_seats}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Add seats inline */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      aria-label={`Add seats for ${ev.name}`}
                      placeholder="+Seats"
                      value={seatInputs[ev.id] ?? ''}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                      }
                      className="w-24 rounded-xl border border-slate-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={addingSeatsId === ev.id}
                      onClick={() => handleAddSeats(ev)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEditing(ev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-violet-400 hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(ev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
