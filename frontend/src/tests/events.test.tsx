import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../services/api';
import type { EventItem } from '../types';
import { futureEventIso, renderAppAt, sampleEvent } from './testHelpers';

const musicEvent: EventItem = {
  ...sampleEvent,
  id: 11,
  event_code: 'EVT-MUS-01',
  name: 'Synthwave Live Night',
  venue: 'Echo Arena',
  category: 'Music',
  ticket_price: 85,
  available_seats: 12,
  event_datetime: futureEventIso,
};

describe('Events Dashboard & Search Filters', () => {
  it('renders loading state, upcoming events, and handles error and empty states', async () => {
    let resolveEvents!: (val: EventItem[]) => void;
    const pendingPromise = new Promise<EventItem[]>((resolve) => {
      resolveEvents = resolve;
    });
    vi.spyOn(eventsApi, 'list').mockReturnValueOnce(pendingPromise);

    renderAppAt('/');
    expect(screen.getByRole('status')).toHaveTextContent(/loading upcoming events/i);

    resolveEvents([sampleEvent, musicEvent]);
    expect(await screen.findByText('Craftsmanship Conf')).toBeInTheDocument();
    expect(screen.getByText('Synthwave Live Night')).toBeInTheDocument();
    expect(screen.getByText(/25 seats available/i)).toBeInTheDocument();
  });

  it('displays error banner when API request fails', async () => {
    vi.spyOn(eventsApi, 'list').mockRejectedValueOnce(new Error('Network unavailable'));

    renderAppAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(/network unavailable/i);
  });

  it('filters events by name, venue, category, price, and resets filters', async () => {
    const user = userEvent.setup();
    const listSpy = vi.spyOn(eventsApi, 'list').mockResolvedValue([sampleEvent, musicEvent]);
    const searchSpy = vi.spyOn(eventsApi, 'search').mockResolvedValue([musicEvent]);

    renderAppAt('/');
    expect(await screen.findByText('Craftsmanship Conf')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Synthwave');
    await user.type(screen.getByLabelText(/venue/i), 'Echo');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Music');
    await user.type(screen.getByLabelText(/min price/i), '40');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Synthwave',
          venue: 'Echo',
          category: 'Music',
          min_price: '40',
          max_price: '100',
        })
      );
    });

    expect(await screen.findByText('Synthwave Live Night')).toBeInTheDocument();
    expect(screen.queryByText('Craftsmanship Conf')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset/i }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('shows empty state when no events match search filters', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([sampleEvent]);
    vi.spyOn(eventsApi, 'search').mockResolvedValue([]);

    renderAppAt('/');
    await screen.findByText('Craftsmanship Conf');

    await user.type(screen.getByLabelText(/event name/i), 'NonExistent');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByText(/no matching upcoming events/i)).toBeInTheDocument();
  });
});
