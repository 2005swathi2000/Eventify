import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api';
import type { EventItem, User } from '../types';

export function makeJwt(expSecondsFromNow = 3600): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + expSecondsFromNow;
  const payload = btoa(JSON.stringify({ sub: '1', exp }));
  return `${header}.${payload}.signature`;
}

export const sampleCustomer: User = {
  id: 1,
  name: 'Alice Customer',
  email: 'alice@example.com',
  role: 'customer',
  created_at: '2026-12-01T10:00:00Z',
};

export const sampleAdmin: User = {
  id: 2,
  name: 'Admin User',
  email: 'admin@eventify.local',
  role: 'admin',
  created_at: '2026-12-01T10:00:00Z',
};

export function seedStoredSession(user: User, expSecondsFromNow = 3600) {
  localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt(expSecondsFromNow));
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export const futureEventIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
export const pastEventIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

export const sampleEvent: EventItem = {
  id: 10,
  event_code: 'EVT-TECH-01',
  name: 'Craftsmanship Conf',
  venue: 'Bengaluru Hall',
  category: 'Technology',
  description: 'Software craftsmanship and TDD workshop.',
  event_datetime: futureEventIso,
  ticket_price: 50,
  available_seats: 25,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};

export function renderAppAt(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}
