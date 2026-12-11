import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, eventsApi, TOKEN_STORAGE_KEY } from '../services/api';
import {
  makeJwt,
  renderAppAt,
  sampleAdmin,
  sampleCustomer,
  sampleEvent,
  seedStoredSession,
} from './testHelpers';

describe('Authentication & Protected Routes', () => {
  beforeEach(() => {
    vi.spyOn(eventsApi, 'list').mockResolvedValue([sampleEvent]);
  });

  it('registers a new customer successfully', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'register').mockResolvedValueOnce(sampleCustomer);

    renderAppAt('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Alice Customer');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'StrongPass123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        name: 'Alice Customer',
        email: 'alice@example.com',
        password: 'StrongPass123!',
      });
    });

    expect(await screen.findByText(/account created successfully/i)).toBeInTheDocument();
  });

  it('handles duplicate email errors during registration', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'register').mockRejectedValueOnce(
      new Error('An account with this email already exists')
    );

    renderAppAt('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'StrongPass123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
  });

  it('logs in user, never stores password in localStorage, and displays invalid login errors', async () => {
    const user = userEvent.setup();
    const token = makeJwt();
    vi.spyOn(authApi, 'me').mockResolvedValue(sampleCustomer);
    vi.spyOn(authApi, 'login')
      .mockRejectedValueOnce(new Error('Invalid email or password'))
      .mockResolvedValueOnce({
        access_token: token,
        token_type: 'bearer',
        user: sampleCustomer,
      });

    renderAppAt('/login');

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(token);
    });

    const allStorageValues = Object.values(localStorage);
    expect(allStorageValues.some((v) => v.includes('StrongPass123!'))).toBe(false);
    expect(await screen.findByText('Alice Customer')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users from private routes to login', async () => {
    renderAppAt('/bookings');
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('blocks customers from accessing admin dashboard route', async () => {
    seedStoredSession(sampleCustomer);
    vi.spyOn(authApi, 'me').mockResolvedValue(sampleCustomer);
    renderAppAt('/admin');
    expect(await screen.findByText(/discover & book unforgettable events/i)).toBeInTheDocument();
  });

  it('clears expired tokens on startup and redirects to login', async () => {
    seedStoredSession(sampleAdmin, -60);
    renderAppAt('/bookings');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });
});
