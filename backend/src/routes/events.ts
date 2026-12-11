import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// GET /api/events - List all upcoming events
router.get('/', async (_req: AuthRequest, res: Response) => {
  try {
    const events = await prisma.event.findMany({
      where: { dateTime: { gt: new Date() } },
      orderBy: { dateTime: 'asc' },
    });
    res.json(events);
  } catch {
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// GET /api/events/search - Search events by name, venue, category, date range, or price range
router.get('/search', async (req: AuthRequest, res: Response) => {
  try {
    const { name, venue, category, startDate, endDate, minPrice, maxPrice } = req.query;

    const where: Record<string, unknown> = {};

    if (name && typeof name === 'string') {
      where.name = { contains: name };
    }
    if (venue && typeof venue === 'string') {
      where.venue = { contains: venue };
    }
    if (category && typeof category === 'string') {
      where.category = { equals: category };
    }

    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {};
      if (startDate && typeof startDate === 'string') dateFilter.gte = new Date(startDate);
      if (endDate && typeof endDate === 'string') dateFilter.lte = new Date(endDate);
      where.dateTime = dateFilter;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (minPrice !== undefined) priceFilter.gte = Number(minPrice);
      if (maxPrice !== undefined) priceFilter.lte = Number(maxPrice);
      where.ticketPrice = priceFilter;
    }

    const events = await prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });

    res.json(events);
  } catch {
    res.status(500).json({ error: 'Failed to search events' });
  }
});

// POST /api/events - Add a new event (Admin only)
router.post('/', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable } = req.body;

    if (!eventCode || !name || !venue || !category || !dateTime || ticketPrice === undefined || seatsAvailable === undefined) {
      res.status(400).json({ error: 'All event fields are required' });
      return;
    }

    const existing = await prisma.event.findUnique({ where: { eventCode } });
    if (existing) {
      res.status(409).json({ error: 'An event with this event code already exists' });
      return;
    }

    const event = await prisma.event.create({
      data: {
        eventCode,
        name,
        venue,
        category,
        dateTime: new Date(dateTime),
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number(seatsAvailable),
      },
    });

    res.status(201).json(event);
  } catch {
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// PUT /api/events/:id - Update event details (Admin only)
router.put('/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable } = req.body;

    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    if (eventCode && eventCode !== existing.eventCode) {
      const codeConflict = await prisma.event.findUnique({ where: { eventCode } });
      if (codeConflict) {
        res.status(409).json({ error: 'An event with this event code already exists' });
        return;
      }
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...(eventCode !== undefined && { eventCode }),
        ...(name !== undefined && { name }),
        ...(venue !== undefined && { venue }),
        ...(category !== undefined && { category }),
        ...(dateTime !== undefined && { dateTime: new Date(dateTime) }),
        ...(ticketPrice !== undefined && { ticketPrice: Number(ticketPrice) }),
        ...(seatsAvailable !== undefined && { seatsAvailable: Number(seatsAvailable) }),
      },
    });

    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// DELETE /api/events/:id - Delete an event (Admin only)
router.delete('/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    await prisma.event.delete({ where: { id } });
    res.json({ message: 'Event deleted successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

export default router;
