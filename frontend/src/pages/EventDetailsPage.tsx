import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Ticket,
  Users,
} from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../hooks/useAuth';
import { bookingsApi, eventsApi, extractApiErrorMessage } from '../services/api';
import type { Booking, EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/formatters';

export const EventDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const eventId = Number(id);
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ticketsInput, setTicketsInput] = useState('1');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const loadEvent = useCallback(async () => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setError('Invalid event ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await eventsApi.getById(eventId);
      setEvent(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  if (loading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <StatusAlert variant="error" message={error ?? 'Event not found.'} />
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-violet-300 hover:text-violet-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Upcoming Events
        </Link>
      </div>
    );
  }

  const isPastEvent = new Date(event.event_datetime).getTime() <= Date.now();
  const isSoldOut = event.available_seats <= 0;
  const parsedTickets = Number(ticketsInput);
  const isValidTicketInt =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && ticketsInput.trim() !== '';
  const estimatedTotal = isValidTicketInt ? parsedTickets * event.ticket_price : 0;

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    setConfirmedBooking(null);

    if (!isValidTicketInt) {
      setBookingError('Ticket quantity must be a whole number of at least 1.');
      return;
    }
    if (parsedTickets > event.available_seats) {
      setBookingError(`Only ${event.available_seats} seats are currently available.`);
      return;
    }

    setBookingSubmitting(true);
    try {
      const created = await bookingsApi.book(event.id, parsedTickets);
      setConfirmedBooking(created);
      setEvent((prev) =>
        prev ? { ...prev, available_seats: prev.available_seats - created.tickets } : prev
      );
      setTicketsInput('1');
    } catch (err) {
      setBookingError(extractApiErrorMessage(err, 'Failed to complete booking.'));
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-violet-300"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Events
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main Event Details */}
        <section className="glass-panel rounded-3xl p-8 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-inset ring-violet-500/30">
              {event.category}
            </span>
            <span className="font-mono text-xs text-slate-400">Code: {event.event_code}</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">{event.name}</h1>

          <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-navy-950/70 p-5 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-5 w-5 text-violet-400" aria-hidden="true" />
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Date & Time</p>
                <p className="mt-0.5 text-sm font-medium text-white">
                  {formatEventDate(event.event_datetime)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-violet-400" aria-hidden="true" />
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Venue</p>
                <p className="mt-0.5 text-sm font-medium text-white">{event.venue}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 text-violet-400" aria-hidden="true" />
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Remaining Seats</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${
                    isSoldOut ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {isSoldOut ? 'Sold Out (0)' : `${event.available_seats} available`}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="text-lg font-bold text-white">About This Event</h2>
            <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-slate-300">
              {event.description}
            </p>
          </div>
        </section>

        {/* Booking Card */}
        <aside className="glass-panel h-fit rounded-3xl p-6">
          <div className="flex items-baseline justify-between border-b border-slate-800 pb-4">
            <span className="text-sm text-slate-400">Price per ticket</span>
            <span className="text-2xl font-extrabold text-white">
              {formatCurrency(event.ticket_price)}
            </span>
          </div>

          {confirmedBooking && (
            <div
              role="status"
              className="mt-5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-100"
            >
              <div className="flex items-center gap-2 font-semibold text-emerald-300">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                Booking Confirmed!
              </div>
              <dl className="mt-3 space-y-1 text-xs text-emerald-200/90">
                <div className="flex justify-between">
                  <dt>Booking ID:</dt>
                  <dd className="font-mono font-semibold">#{confirmedBooking.id}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Tickets:</dt>
                  <dd className="font-semibold">{confirmedBooking.tickets}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Total Paid:</dt>
                  <dd className="font-semibold">{formatCurrency(confirmedBooking.total_price)}</dd>
                </div>
              </dl>
              <Link
                to="/bookings"
                className="mt-4 block rounded-xl bg-emerald-600 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-500"
              >
                View My Bookings
              </Link>
            </div>
          )}

          {bookingError && (
            <div className="mt-5">
              <StatusAlert variant="error" message={bookingError} />
            </div>
          )}

          {isPastEvent ? (
            <div className="mt-5">
              <StatusAlert variant="error" message="This event has already started and cannot be booked." />
            </div>
          ) : isSoldOut ? (
            <div className="mt-5">
              <StatusAlert variant="error" message="This event is sold out." />
            </div>
          ) : !isAuthenticated ? (
            <div className="mt-6 space-y-3">
              <p className="text-sm text-slate-300">
                Sign in with your Eventify account to reserve tickets for this event.
              </p>
              <Link
                to="/login"
                state={{ from: location.pathname }}
                className="block w-full rounded-xl bg-violet-600 py-3 text-center text-sm font-semibold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
              >
                Sign In to Book Tickets
              </Link>
            </div>
          ) : (
            <form onSubmit={handleBook} className="mt-6 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="ticket-quantity"
                  className="mb-1.5 block text-sm font-medium text-slate-300"
                >
                  Number of Tickets
                </label>
                <input
                  id="ticket-quantity"
                  type="number"
                  min={1}
                  max={event.available_seats}
                  step={1}
                  value={ticketsInput}
                  onChange={(e) => setTicketsInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-navy-950/90 px-4 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-navy-950/70 px-4 py-3">
                <span className="text-sm text-slate-400">Total Amount</span>
                <span className="text-lg font-bold text-violet-300">
                  {formatCurrency(estimatedTotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={bookingSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                {bookingSubmitting ? 'Confirming Reservation...' : 'Confirm Booking'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
};
