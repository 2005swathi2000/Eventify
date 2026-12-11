import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { eventsApi, extractApiErrorMessage } from '../services/api';
import type { EventItem, EventSearchParams } from '../types';

const DEFAULT_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  start_date: '',
  end_date: '',
  min_price: '',
  max_price: '',
};

const QUICK_CATEGORIES = ['Technology', 'Music', 'Design', 'Comedy', 'Arts'];

export const EventsDashboardPage: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUpcomingEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await eventsApi.list();
      setEvents(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const runSearch = useCallback(async (searchParams: EventSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const hasAnyFilter = Object.values(searchParams).some(
        (v) => v !== '' && v !== undefined && v !== false
      );
      const data = hasAnyFilter ? await eventsApi.search(searchParams) : await eventsApi.list();
      setEvents(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to search events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(filters);
  };

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
    loadUpcomingEvents();
  };

  const handleQuickCategory = (category: string) => {
    const nextCategory = filters.category === category ? '' : category;
    const nextFilters = { ...filters, category: nextCategory };
    setFilters(nextFilters);
    runSearch(nextFilters);
  };

  const categories = useMemo(() => {
    const set = new Set(QUICK_CATEGORIES);
    events.forEach((ev) => set.add(ev.category));
    return Array.from(set);
  }, [events]);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-navy-900 via-navy-800 to-violet-950/60 p-8 shadow-2xl sm:p-10">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-inset ring-violet-400/30">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Live Experiences & Instant Seat Locking
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Discover & Book Unforgettable Events
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg">
            Explore curated concerts, engineering summits, and live workshops with real-time seat
            availability and guaranteed transactional reservations.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {QUICK_CATEGORIES.map((cat) => {
            const active = filters.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleQuickCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/30'
                    : 'border border-slate-700 bg-navy-950/60 text-slate-300 hover:border-violet-400/50 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filters */}
      <EventFilters
        filters={filters}
        categories={categories}
        onChange={setFilters}
        onSubmit={handleSubmit}
        onReset={handleReset}
      />

      {/* Error */}
      {error && <StatusAlert variant="error" message={error} />}

      {/* Events List */}
      <section aria-label="Upcoming events">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Upcoming Events</h2>
          {!loading && (
            <span className="text-sm text-slate-400">
              {events.length} {events.length === 1 ? 'event' : 'events'} found
            </span>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading upcoming events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No matching upcoming events"
            description="Try adjusting your search filters or reset them to browse all upcoming events."
            action={
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Show All Upcoming Events
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
