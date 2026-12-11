import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
}

export const EventCard: React.FC<EventCardProps> = ({ event }) => {
  const isSoldOut = event.available_seats === 0;
  const isLowSeats = event.available_seats > 0 && event.available_seats <= 10;

  return (
    <article className="group glass-panel flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/50 hover:shadow-xl hover:shadow-violet-950/40">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300 ring-1 ring-inset ring-violet-500/30">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.event_code}</span>
        </div>

        <h3 className="mt-4 text-xl font-bold leading-snug text-white transition-colors group-hover:text-violet-200">
          {event.name}
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-400">
          {event.description}
        </p>

        <div className="mt-5 space-y-2.5 text-sm text-slate-300">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
            <span>{formatEventDate(event.event_datetime)}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <MapPin className="h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
            {isSoldOut ? (
              <span className="font-semibold text-rose-400">Sold out</span>
            ) : (
              <span className={isLowSeats ? 'font-semibold text-amber-300' : 'text-emerald-300'}>
                {event.available_seats} seats available
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4">
        <div>
          <span className="block text-xs uppercase tracking-wider text-slate-400">Ticket Price</span>
          <span className="text-lg font-bold text-white">{formatCurrency(event.ticket_price)}</span>
        </div>

        <Link
          to={`/events/${event.id}`}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            isSoldOut
              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              : 'bg-violet-600 text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500'
          }`}
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          {isSoldOut ? 'View Event' : 'Book Tickets'}
        </Link>
      </div>
    </article>
  );
};
