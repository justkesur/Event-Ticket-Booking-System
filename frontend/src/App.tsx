import { useState, useEffect, type FormEvent } from 'react';
import { Calendar, MapPin, Ticket, Search, LogOut, Plus, Trash2, Edit, Users } from 'lucide-react';
import { api, type User, type EventItem, type BookingItem } from './api';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });

  const [tab, setTab] = useState<'events' | 'bookings' | 'admin'>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Auth form state
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'USER' });

  // Search state
  const [search, setSearch] = useState({ name: '', venue: '', category: '', minPrice: '', maxPrice: '' });

  // Booking modal state
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [ticketCount, setTicketCount] = useState(1);

  // Admin form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    eventCode: '',
    name: '',
    venue: '',
    category: 'concert',
    dateTime: '',
    ticketPrice: '',
    seatsAvailable: '',
  });
  const [addSeatsMap, setAddSeatsMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (token) {
      loadEvents();
      loadBookings();
    }
  }, [token]);

  async function loadEvents() {
    if (!token) return;
    try {
      const data = await api.getEvents(token);
      setEvents(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function loadBookings() {
    if (!token) return;
    try {
      const data = await api.getMyBookings(token);
      setBookings(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = isRegister
        ? await api.register(authForm)
        : await api.login({ email: authForm.email, password: authForm.password });
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError('');
    try {
      const hasFilters = Object.values(search).some((v) => v !== '');
      const data = hasFilters ? await api.searchEvents(token, search) : await api.getEvents(token);
      setEvents(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!token || !bookingEvent) return;
    setError('');
    setMessage('');
    try {
      await api.bookTickets(token, bookingEvent.id, ticketCount);
      setMessage(`Booked ${ticketCount} ticket(s) for ${bookingEvent.name}!`);
      setBookingEvent(null);
      setTicketCount(1);
      await loadEvents();
      await loadBookings();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleCancelBooking(id: string) {
    if (!token) return;
    setError('');
    setMessage('');
    try {
      await api.cancelBooking(token, id);
      setMessage('Booking cancelled and seats returned.');
      await loadEvents();
      await loadBookings();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleSaveEvent(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError('');
    setMessage('');
    try {
      const payload = {
        ...eventForm,
        dateTime: new Date(eventForm.dateTime).toISOString(),
        ticketPrice: Number(eventForm.ticketPrice),
        seatsAvailable: Number(eventForm.seatsAvailable),
      };
      if (editingId) {
        await api.updateEvent(token, editingId, payload);
        setMessage('Event updated.');
      } else {
        await api.createEvent(token, payload);
        setMessage('Event created.');
      }
      setEditingId(null);
      setEventForm({ eventCode: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: '' });
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleDeleteEvent(id: string) {
    if (!token) return;
    setError('');
    try {
      await api.deleteEvent(token, id);
      setMessage('Event deleted.');
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleAddSeats(id: string) {
    if (!token) return;
    const seats = Number(addSeatsMap[id] || 0);
    if (seats < 1) return;
    setError('');
    try {
      await api.addSeats(token, id, seats);
      setMessage(`Added ${seats} seats.`);
      setAddSeatsMap((prev) => ({ ...prev, [id]: '' }));
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!token || !user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-2 mb-6">
            <Ticket className="w-7 h-7 text-indigo-400" />
            <h1 className="text-2xl font-bold">EventBooker</h1>
          </div>
          <h2 className="text-lg font-semibold mb-4">{isRegister ? 'Create an account' : 'Sign in to your account'}</h2>
          {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">{error}</div>}
          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
                />
                <select
                  value={authForm.role}
                  onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
                >
                  <option value="USER">Standard User</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </>
            )}
            <input
              type="email"
              placeholder="Email"
              required
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="password"
              placeholder="Password"
              required
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold transition cursor-pointer"
            >
              {isRegister ? 'Register' : 'Login'}
            </button>
          </form>
          <button
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="mt-4 text-sm text-indigo-400 hover:underline cursor-pointer"
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Register"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="border-b border-slate-800 bg-slate-900/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
            <Ticket className="w-6 h-6 text-indigo-400" />
            <span>EventBooker</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setTab('events')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${tab === 'events' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              Events
            </button>
            <button
              onClick={() => setTab('bookings')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${tab === 'bookings' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              My Bookings
            </button>
            {user.role === 'ADMIN' && (
              <button
                onClick={() => setTab('admin')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${tab === 'admin' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                Admin
              </button>
            )}
            <span className="hidden sm:inline text-xs text-slate-400">{user.name} ({user.role})</span>
            <button onClick={logout} title="Logout" className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">{error}</div>}
        {message && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">{message}</div>}

        {tab === 'events' && (
          <div>
            <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-6 gap-3 mb-8 bg-slate-900 p-4 rounded-xl border border-slate-800">
              <input
                type="text"
                placeholder="Event name..."
                value={search.name}
                onChange={(e) => setSearch({ ...search, name: e.target.value })}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="text"
                placeholder="Venue..."
                value={search.venue}
                onChange={(e) => setSearch({ ...search, venue: e.target.value })}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <select
                value={search.category}
                onChange={(e) => setSearch({ ...search, category: e.target.value })}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              >
                <option value="">All Categories</option>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
              <input
                type="number"
                placeholder="Min $"
                value={search.minPrice}
                onChange={(e) => setSearch({ ...search, minPrice: e.target.value })}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="number"
                placeholder="Max $"
                value={search.maxPrice}
                onChange={(e) => setSearch({ ...search, maxPrice: e.target.value })}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold cursor-pointer">
                <Search className="w-4 h-4" /> Search
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((ev) => {
                const isPast = new Date(ev.dateTime) <= new Date();
                const isSoldOut = ev.seatsAvailable <= 0;
                const disabled = isPast || isSoldOut;

                return (
                  <div key={ev.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-indigo-400 font-semibold uppercase mb-2">
                        <span>{ev.category}</span>
                        <span className="text-slate-500">{ev.eventCode}</span>
                      </div>
                      <h3 className="text-lg font-bold mb-2">{ev.name}</h3>
                      <div className="space-y-1.5 text-sm text-slate-400 mb-4">
                        <div className="flex items-center gap-2"><MapPin className="w-4 h-4" /> {ev.venue}</div>
                        <div className="flex items-center gap-2"><Calendar className="w-4 h-4" /> {new Date(ev.dateTime).toLocaleString()}</div>
                        <div className="flex items-center gap-2"><Users className="w-4 h-4" /> {ev.seatsAvailable} seats left</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                      <span className="text-xl font-bold text-white">${ev.ticketPrice.toFixed(2)}</span>
                      <button
                        disabled={disabled}
                        onClick={() => {
                          setBookingEvent(ev);
                          setTicketCount(1);
                        }}
                        className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isPast ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'bookings' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold mb-4">My Bookings</h2>
            {bookings.length === 0 && <p className="text-slate-400">You have no bookings yet.</p>}
            {bookings.map((b) => {
              const canCancel = b.status === 'confirmed' && new Date(b.event.dateTime) > new Date();
              return (
                <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold text-lg">{b.event.name}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${b.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                        {b.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400">
                      {b.tickets} ticket(s) • Total: <span className="text-white font-semibold">${b.totalPrice.toFixed(2)}</span> • Booked {new Date(b.bookedAt).toLocaleString()}
                    </p>
                  </div>
                  {canCancel && (
                    <button
                      onClick={() => handleCancelBooking(b.id)}
                      className="px-4 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-sm font-semibold cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'admin' && user.role === 'ADMIN' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form onSubmit={handleSaveEvent} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 h-fit">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" /> {editingId ? 'Edit Event' : 'Add New Event'}
              </h2>
              <input
                type="text"
                placeholder="Event Code (e.g. EVT-101)"
                required
                value={eventForm.eventCode}
                onChange={(e) => setEventForm({ ...eventForm, eventCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="text"
                placeholder="Event Name"
                required
                value={eventForm.name}
                onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="text"
                placeholder="Venue"
                required
                value={eventForm.venue}
                onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <select
                value={eventForm.category}
                onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
              <input
                type="datetime-local"
                required
                value={eventForm.dateTime}
                onChange={(e) => setEventForm({ ...eventForm, dateTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Ticket Price ($)"
                required
                value={eventForm.ticketPrice}
                onChange={(e) => setEventForm({ ...eventForm, ticketPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                type="number"
                placeholder="Seats Available"
                required
                value={eventForm.seatsAvailable}
                onChange={(e) => setEventForm({ ...eventForm, seatsAvailable: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm cursor-pointer">
                {editingId ? 'Update Event' : 'Create Event'}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-lg font-bold">Manage Events</h2>
              {events.map((ev) => (
                <div key={ev.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-indigo-400 font-semibold">{ev.eventCode} • {ev.category}</div>
                    <div className="font-bold">{ev.name}</div>
                    <div className="text-sm text-slate-400">{ev.venue} • {ev.seatsAvailable} seats • ${ev.ticketPrice}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="+Seats"
                      value={addSeatsMap[ev.id] || ''}
                      onChange={(e) => setAddSeatsMap({ ...addSeatsMap, [ev.id]: e.target.value })}
                      className="w-20 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs"
                    />
                    <button onClick={() => handleAddSeats(ev.id)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 text-xs font-semibold cursor-pointer">
                      Add
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(ev.id);
                        setEventForm({
                          eventCode: ev.eventCode,
                          name: ev.name,
                          venue: ev.venue,
                          category: ev.category,
                          dateTime: ev.dateTime.slice(0, 16),
                          ticketPrice: String(ev.ticketPrice),
                          seatsAvailable: String(ev.seatsAvailable),
                        });
                      }}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDeleteEvent(ev.id)} className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {bookingEvent && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleBook} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="text-lg font-bold">Book Tickets: {bookingEvent.name}</h3>
            <p className="text-sm text-slate-400">{bookingEvent.seatsAvailable} seats available at ${bookingEvent.ticketPrice.toFixed(2)} each</p>
            <input
              type="number"
              min={1}
              max={bookingEvent.seatsAvailable}
              value={ticketCount}
              onChange={(e) => setTicketCount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            />
            <div className="text-sm font-semibold">Total: ${(ticketCount * bookingEvent.ticketPrice).toFixed(2)}</div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setBookingEvent(null)} className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold cursor-pointer">
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
