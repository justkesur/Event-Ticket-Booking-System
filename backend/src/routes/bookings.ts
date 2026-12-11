import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// POST /api/events/:id/book - Book tickets for an event
router.post('/events/:id/book', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { tickets } = req.body;
    const userId = req.user!.userId;

    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      res.status(400).json({ error: 'Ticket count must be a whole number of at least 1' });
      return;
    }

    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    if (event.dateTime <= new Date()) {
      res.status(400).json({ error: 'Cannot book tickets for a past event' });
      return;
    }

    if (tickets > event.seatsAvailable) {
      res.status(400).json({ error: 'Not enough seats available' });
      return;
    }

    const totalPrice = event.ticketPrice * tickets;

    const [booking] = await prisma.$transaction([
      prisma.booking.create({
        data: {
          userId,
          eventId: id,
          tickets,
          totalPrice,
          status: 'confirmed',
        },
        include: { event: true },
      }),
      prisma.event.update({
        where: { id },
        data: { seatsAvailable: { decrement: tickets } },
      }),
    ]);

    res.status(201).json(booking);
  } catch {
    res.status(500).json({ error: 'Failed to book tickets' });
  }
});

// POST /api/events/:id/add-seats - Add seats to an event (Admin only)
router.post('/events/:id/add-seats', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { seats } = req.body;

    if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1) {
      res.status(400).json({ error: 'Seats must be a whole number of at least 1' });
      return;
    }

    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    const updated = await prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } },
    });

    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to add seats' });
  }
});

// GET /api/bookings/me - View logged-in user's bookings
router.get('/bookings/me', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
    res.json(bookings);
  } catch {
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// POST /api/bookings/:id/cancel - Cancel a booking (owner only, before event starts)
router.post('/bookings/:id/cancel', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { event: true },
    });

    if (!booking) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }

    if (booking.userId !== userId) {
      res.status(403).json({ error: 'You can only cancel your own bookings' });
      return;
    }

    if (booking.status === 'cancelled') {
      res.status(400).json({ error: 'Booking is already cancelled' });
      return;
    }

    if (booking.event.dateTime <= new Date()) {
      res.status(400).json({ error: 'Cannot cancel a booking after the event has started' });
      return;
    }

    const [updatedBooking] = await prisma.$transaction([
      prisma.booking.update({
        where: { id },
        data: { status: 'cancelled' },
        include: { event: true },
      }),
      prisma.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      }),
    ]);

    res.json(updatedBooking);
  } catch {
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
});

export default router;
