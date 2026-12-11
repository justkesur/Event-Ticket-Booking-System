import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';

describe('Events API (/api/events)', () => {
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = () =>
    new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'ADMIN',
    });
    adminToken = adminRes.body.token;

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'password123',
      role: 'USER',
    });
    userToken = userRes.body.token;
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  describe('POST /api/events', () => {
    it('allows Admin to create an event', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-001',
          name: 'Rock Concert',
          venue: 'Madison Square Garden',
          category: 'concert',
          dateTime: futureDate(10),
          ticketPrice: 99.5,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.eventCode).toBe('EVT-001');
      expect(res.body.seatsAvailable).toBe(100);
    });

    it('forbids non-Admin users from creating an event (403)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-002',
          name: 'Jazz Night',
          venue: 'Blue Note',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 40,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-DUP',
          name: 'Event 1',
          venue: 'Venue A',
          category: 'conference',
          dateTime: futureDate(5),
          ticketPrice: 25,
          seatsAvailable: 50,
        });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-DUP',
          name: 'Event 2',
          venue: 'Venue B',
          category: 'sports',
          dateTime: futureDate(6),
          ticketPrice: 30,
          seatsAvailable: 60,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'UP-1',
            name: 'Tech Summit 2026',
            venue: 'Convention Center',
            category: 'conference',
            dateTime: new Date(futureDate(10)),
            ticketPrice: 150,
            seatsAvailable: 200,
          },
          {
            eventCode: 'UP-2',
            name: 'Indie Rock Live',
            venue: 'City Arena',
            category: 'concert',
            dateTime: new Date(futureDate(20)),
            ticketPrice: 60,
            seatsAvailable: 80,
          },
          {
            eventCode: 'PAST-1',
            name: 'Old Concert',
            venue: 'City Arena',
            category: 'concert',
            dateTime: new Date(pastDate()),
            ticketPrice: 40,
            seatsAvailable: 10,
          },
        ],
      });
    });

    it('lists only upcoming events', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body.map((e: { eventCode: string }) => e.eventCode)).not.toContain('PAST-1');
    });

    it('searches events by category and price range', async () => {
      const res = await request(app)
        .get('/api/events/search?category=concert&minPrice=50&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe('UP-2');
    });

    it('searches events by name and venue', async () => {
      const res = await request(app)
        .get('/api/events/search?name=Tech&venue=Convention')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe('UP-1');
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('allows Admin to update and delete an event, and rejects duplicate eventCode on update', async () => {
      const e1 = await prisma.event.create({
        data: {
          eventCode: 'EDIT-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'theatre',
          dateTime: new Date(futureDate(15)),
          ticketPrice: 75,
          seatsAvailable: 50,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: 'EDIT-2',
          name: 'Second Event',
          venue: 'Other Venue',
          category: 'sports',
          dateTime: new Date(futureDate(16)),
          ticketPrice: 80,
          seatsAvailable: 50,
        },
      });

      const dupRes = await request(app)
        .put(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EDIT-2' });
      expect(dupRes.status).toBe(409);

      const updateRes = await request(app)
        .put(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name', ticketPrice: 85 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.name).toBe('Updated Name');
      expect(updateRes.body.ticketPrice).toBe(85);

      const delRes = await request(app)
        .delete(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);
    });
  });
});
