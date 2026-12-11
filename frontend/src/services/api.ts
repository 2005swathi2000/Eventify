import axios, { AxiosError } from 'axios';
import type {
  AuthResponse,
  Booking,
  EventFormPayload,
  EventItem,
  EventSearchParams,
  User,
} from '../types';

export const TOKEN_STORAGE_KEY = 'eventify_token';
export const USER_STORAGE_KEY = 'eventify_user';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { detail?: unknown } | undefined;
    if (typeof data?.detail === 'string') {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const first = data.detail[0] as { msg?: string };
      if (first?.msg) {
        return first.msg;
      }
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export const authApi = {
  async register(payload: { name: string; email: string; password: string }): Promise<User> {
    const { data } = await apiClient.post<User>('/api/auth/register', payload);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/api/auth/login', payload);
    return data;
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>('/api/auth/me');
    return data;
  },
};

export const eventsApi = {
  async list(includePast = false): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>('/api/events', {
      params: includePast ? { include_past: true } : undefined,
    });
    return data;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleanedParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
    );
    const { data } = await apiClient.get<EventItem[]>('/api/events/search', {
      params: cleanedParams,
    });
    return data;
  },

  async getById(eventId: number): Promise<EventItem> {
    const { data } = await apiClient.get<EventItem>(`/api/events/${eventId}`);
    return data;
  },

  async create(payload: EventFormPayload): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>('/api/events', payload);
    return data;
  },

  async update(eventId: number, payload: Partial<EventFormPayload>): Promise<EventItem> {
    const { data } = await apiClient.put<EventItem>(`/api/events/${eventId}`, payload);
    return data;
  },

  async remove(eventId: number): Promise<void> {
    await apiClient.delete(`/api/events/${eventId}`);
  },

  async addSeats(eventId: number, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>(`/api/events/${eventId}/add-seats`, { seats });
    return data;
  },
};

export const bookingsApi = {
  async book(eventId: number, tickets: number): Promise<Booking> {
    const { data } = await apiClient.post<Booking>(`/api/events/${eventId}/book`, { tickets });
    return data;
  },

  async getMyBookings(): Promise<Booking[]> {
    const { data } = await apiClient.get<Booking[]>('/api/bookings/me');
    return data;
  },

  async cancel(bookingId: number): Promise<Booking> {
    const { data } = await apiClient.post<Booking>(`/api/bookings/${bookingId}/cancel`);
    return data;
  },
};
