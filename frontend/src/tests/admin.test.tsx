import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, eventsApi } from '../services/api';
import type { EventItem } from '../types';
import { renderAppAt, sampleAdmin, sampleEvent, seedStoredSession } from './testHelpers';

describe('Admin Dashboard Event Management', () => {
  beforeEach(() => {
    seedStoredSession(sampleAdmin);
    vi.spyOn(authApi, 'me').mockResolvedValue(sampleAdmin);
  });

  it('validates event form and creates a new event', async () => {
    const user = userEvent.setup();
    const createdEvent: EventItem = {
      ...sampleEvent,
      id: 20,
      event_code: 'EVT-NEW-27',
      name: 'New Summit',
      venue: 'Metro Center',
      category: 'Technology',
      ticket_price: 75,
      available_seats: 100,
    };

    vi.spyOn(eventsApi, 'list').mockResolvedValue([sampleEvent]);
    const createSpy = vi.spyOn(eventsApi, 'create').mockResolvedValue(createdEvent);

    renderAppAt('/admin');
    expect(await screen.findByText('Craftsmanship Conf')).toBeInTheDocument();

    // Submitting empty form triggers validation error
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/all event fields are required/i);
    expect(createSpy).not.toHaveBeenCalled();

    // Fill out and create event
    await user.type(screen.getByLabelText(/event code/i), 'evt-new-27');
    await user.type(screen.getByLabelText(/event name/i), 'New Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Metro Center');
    await user.clear(screen.getByLabelText(/category/i));
    await user.type(screen.getByLabelText(/category/i), 'Technology');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T18:30');
    await user.type(screen.getByLabelText(/ticket price/i), '75');
    await user.type(screen.getByLabelText(/available seats/i), '100');
    await user.type(screen.getByLabelText(/description/i), 'Annual engineering summit.');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('New Summit')).toBeInTheDocument();
  });

  it('edits event, adds seats, and deletes an event', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([sampleEvent]);
    const updateSpy = vi.spyOn(eventsApi, 'update').mockResolvedValue({
      ...sampleEvent,
      name: 'Updated Conf',
    });
    const addSeatsSpy = vi.spyOn(eventsApi, 'addSeats').mockResolvedValue({
      ...sampleEvent,
      name: 'Updated Conf',
      available_seats: 45,
    });
    const deleteSpy = vi.spyOn(eventsApi, 'remove').mockResolvedValue();

    renderAppAt('/admin');
    expect(await screen.findByText('Craftsmanship Conf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    await user.clear(screen.getByLabelText(/event name/i));
    await user.type(screen.getByLabelText(/event name/i), 'Updated Conf');
    await user.click(screen.getByRole('button', { name: /save event changes/i }));
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        sampleEvent.id,
        expect.objectContaining({ name: 'Updated Conf' })
      )
    );
    expect(await screen.findByText('Updated Conf')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/add seats for updated conf/i), '20');
    await user.click(screen.getByRole('button', { name: /add seats/i }));
    await waitFor(() => expect(addSeatsSpy).toHaveBeenCalledWith(sampleEvent.id, 20));
    expect(await screen.findByText(/remaining: 45/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith(sampleEvent.id));
    expect(screen.queryByText('Updated Conf')).not.toBeInTheDocument();
  });
});
