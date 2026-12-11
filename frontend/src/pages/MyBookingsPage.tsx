import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { bookingsApi, extractApiErrorMessage } from '../services/api';
import type { Booking } from '../types';
import { formatCurrency, formatEventDate } from '../utils/formatters';

export const MyBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: number) => {
    setFeedback(null);
    setCancellingId(bookingId);
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setFeedback({
        variant: 'success',
        message: `Booking #${bookingId} was cancelled and seats were restored.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Unable to cancel booking.'),
      });
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelBooking = (booking: Booking): boolean => {
    if (booking.status !== 'confirmed') return false;
    if (!booking.event?.event_datetime) return false;
    return new Date(booking.event.event_datetime).getTime() > Date.now();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review your ticket reservations, locked-in prices, and cancellation eligibility.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-sm font-semibold text-violet-200 hover:bg-violet-500/25"
        >
          Browse Events
        </Link>
      </div>

      {feedback && <StatusAlert variant={feedback.variant} message={feedback.message} />}
      {error && <StatusAlert variant="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="You have no bookings yet"
          description="Explore upcoming events and reserve your seats in seconds."
          action={
            <Link
              to="/"
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              Discover Events
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eligible = canCancelBooking(booking);
            const isConfirmed = booking.status === 'confirmed';
            return (
              <article
                key={booking.id}
                className="glass-panel flex flex-col justify-between gap-6 rounded-2xl p-6 md:flex-row md:items-center"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      Booking #{booking.id}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        isConfirmed
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {booking.event?.event_code && (
                      <span className="font-mono text-xs text-violet-300">
                        {booking.event.event_code}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-white">
                    {booking.event ? (
                      <Link
                        to={`/events/${booking.event.id}`}
                        className="hover:text-violet-300"
                      >
                        {booking.event.name}
                      </Link>
                    ) : (
                      `Event #${booking.event_id}`
                    )}
                  </h2>

                  {booking.event && (
                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        {formatEventDate(booking.event.event_datetime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        {booking.event.venue}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-slate-400">
                    Booked on {formatEventDate(booking.booked_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-6 border-t border-slate-800 pt-4 md:border-t-0 md:pt-0">
                  <div className="flex items-center gap-6">
                    <div>
                      <span className="block text-xs text-slate-400">Tickets</span>
                      <span className="inline-flex items-center gap-1 text-base font-bold text-white">
                        <Ticket className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        {booking.tickets}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-400">Total Price</span>
                      <span className="text-lg font-extrabold text-violet-200">
                        {formatCurrency(booking.total_price)}
                      </span>
                    </div>
                  </div>

                  {eligible && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
