const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  event: EventItem;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

export const api = {
  register: (body: { name: string; email: string; password: string; role?: string }) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getEvents: (token: string) => request<EventItem[]>('/events', {}, token),
  searchEvents: (token: string, params: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '')).toString();
    return request<EventItem[]>(`/events/search?${qs}`, {}, token);
  },
  createEvent: (token: string, body: Omit<EventItem, 'id'>) =>
    request<EventItem>('/events', { method: 'POST', body: JSON.stringify(body) }, token),
  updateEvent: (token: string, id: string, body: Partial<Omit<EventItem, 'id'>>) =>
    request<EventItem>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteEvent: (token: string, id: string) =>
    request<{ message: string }>(`/events/${id}`, { method: 'DELETE' }, token),
  addSeats: (token: string, id: string, seats: number) =>
    request<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }, token),
  bookTickets: (token: string, id: string, tickets: number) =>
    request<BookingItem>(`/events/${id}/book`, { method: 'POST', body: JSON.stringify({ tickets }) }, token),
  getMyBookings: (token: string) => request<BookingItem[]>('/bookings/me', {}, token),
  cancelBooking: (token: string, id: string) =>
    request<BookingItem>(`/bookings/${id}/cancel`, { method: 'POST' }, token),
};
