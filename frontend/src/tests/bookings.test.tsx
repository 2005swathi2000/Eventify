import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, bookingsApi, eventsApi } from '../services/api';
import type { Booking } from '../types';
import {
  futureEventIso,
  pastEventIso,
  renderAppAt,
  sampleCustomer,
  sampleEvent,
  seedStoredSession,
} from './testHelpers';

describe('Event Booking & My Bookings Cancellation', () => {
  beforeEach(() => {
    seedStoredSession(sampleCustomer);
    vi.spyOn(authApi, 'me').mockResolvedValue(sampleCustomer);
  });

  it('validates ticket quantity, books tickets, and shows confirmation receipt', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'getById').mockResolvedValue(sampleEvent);
    const bookSpy = vi.spyOn(bookingsApi, 'book').mockResolvedValue({
      id: 42,
      user_id: sampleCustomer.id,
      event_id: sampleEvent.id,
      tickets: 3,
      total_price: 150,
      booked_at: new Date().toISOString(),
      status: 'confirmed',
      event: sampleEvent,
    });

    renderAppAt(`/events/${sampleEvent.id}`);
    expect(await screen.findByText('Craftsmanship Conf')).toBeInTheDocument();
    expect(screen.getByText(/25 available/i)).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/number of tickets/i);

    // Invalid decimal quantity
    await user.clear(qtyInput);
    await user.type(qtyInput, '1.5');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/whole number/i);
    expect(bookSpy).not.toHaveBeenCalled();

    // Valid quantity 3 -> total $150.00
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');
    expect(screen.getByText('$150.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith(sampleEvent.id, 3);
    });

    expect(await screen.findByText(/booking confirmed!/i)).toBeInTheDocument();
    expect(screen.getByText('#42')).toBeInTheDocument();
    expect(screen.getByText(/22 available/i)).toBeInTheDocument();
  });

  it('lists user bookings and allows cancelling eligible upcoming bookings', async () => {
    const user = userEvent.setup();
    const upcomingBooking: Booking = {
      id: 101,
      user_id: sampleCustomer.id,
      event_id: sampleEvent.id,
      tickets: 2,
      total_price: 100,
      booked_at: '2026-12-10T12:00:00Z',
      status: 'confirmed',
      event: {
        id: sampleEvent.id,
        event_code: sampleEvent.event_code,
        name: 'Craftsmanship Conf',
        venue: 'Bengaluru Hall',
        category: 'Technology',
        event_datetime: futureEventIso,
        ticket_price: 50,
      },
    };
    const pastBooking: Booking = {
      id: 102,
      user_id: sampleCustomer.id,
      event_id: 99,
      tickets: 1,
      total_price: 30,
      booked_at: '2026-12-01T12:00:00Z',
      status: 'confirmed',
      event: {
        id: 99,
        event_code: 'EVT-PAST',
        name: 'Past Hackathon',
        venue: 'Old Hall',
        category: 'Technology',
        event_datetime: pastEventIso,
        ticket_price: 30,
      },
    };

    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([upcomingBooking, pastBooking]);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancel').mockResolvedValue({
      ...upcomingBooking,
      status: 'cancelled',
    });

    renderAppAt('/bookings');
    expect(await screen.findByText('Booking #101')).toBeInTheDocument();
    expect(screen.getByText('Booking #102')).toBeInTheDocument();

    // Only upcoming confirmed booking has Cancel Booking button
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(101);
    });

    expect(await screen.findByText(/booking #101 was cancelled/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});
