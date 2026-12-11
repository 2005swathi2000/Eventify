import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import type { EventSearchParams } from '../types';

interface EventFiltersProps {
  filters: EventSearchParams;
  categories: string[];
  onChange: (next: EventSearchParams) => void;
  onSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
}

export const EventFilters: React.FC<EventFiltersProps> = ({
  filters,
  categories,
  onChange,
  onSubmit,
  onReset,
}) => {
  const update = (key: keyof EventSearchParams, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <form
      onSubmit={onSubmit}
      className="glass-panel rounded-2xl p-5 shadow-xl shadow-black/20"
      aria-label="Event search and filters"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="mb-1.5 block text-xs font-medium text-slate-300">
            Event Name
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="filter-name"
              type="text"
              value={filters.name ?? ''}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Search concerts, summits..."
              className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-venue" className="mb-1.5 block text-xs font-medium text-slate-300">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={(e) => update('venue', e.target.value)}
            placeholder="e.g. Bengaluru, Arena..."
            className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1.5 block text-xs font-medium text-slate-300">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category ?? ''}
            onChange={(e) => update('category', e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="filter-min-price" className="mb-1.5 block text-xs font-medium text-slate-300">
              Min Price ($)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.min_price ?? ''}
              onChange={(e) => update('min_price', e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="mb-1.5 block text-xs font-medium text-slate-300">
              Max Price ($)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.max_price ?? ''}
              onChange={(e) => update('max_price', e.target.value)}
              placeholder="500"
              className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 items-end gap-4 md:grid-cols-4">
        <div>
          <label htmlFor="filter-start-date" className="mb-1.5 block text-xs font-medium text-slate-300">
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.start_date ?? ''}
            onChange={(e) => update('start_date', e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className="mb-1.5 block text-xs font-medium text-slate-300">
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.end_date ?? ''}
            onChange={(e) => update('end_date', e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
        </div>

        <div className="flex items-center gap-3 md:col-span-2 md:justify-end">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-navy-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-colors hover:bg-violet-500"
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Apply Filters
          </button>
        </div>
      </div>
    </form>
  );
};
