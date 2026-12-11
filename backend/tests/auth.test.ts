import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';

describe('Auth API (/api/auth)', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toMatchObject({
        name: 'Alice',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects duplicate email registration with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice 2',
        email: 'alice@example.com',
        password: 'password456',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toBeDefined();
    });

    it('rejects missing required fields with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'alice@example.com',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'secret123',
      });
    });

    it('logs in with valid credentials and returns a JWT token', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'secret123',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toMatchObject({
        name: 'Bob',
        email: 'bob@example.com',
      });
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects invalid password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'wrongpassword',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toBeDefined();
    });
  });
});
