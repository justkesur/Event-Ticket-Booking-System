# Event Ticket Booking System (TDD Kata)

A full-stack Event Ticket Booking System built with **Node.js, TypeScript, Express, Prisma (SQLite), Vitest, Supertest, React, and Tailwind CSS**, following strict **Test-Driven Development (Red-Green-Refactor)** principles.

## Features
- **Authentication & Authorization:** JWT-based registration and login with `USER` and `ADMIN` roles.
- **Events Management:** Admin CRUD for events, unique `eventCode` enforcement, upcoming events listing, and multi-criteria search (name, venue, category, date range, price range).
- **Ticket Booking & Cancellation:** Atomic ticket booking with seat validation, past-event protection, price-at-booking calculation, and owner-only pre-event cancellation with automatic seat restoration.
- **Modern SPA Frontend:** Responsive React + Tailwind CSS interface with Auth, Events Dashboard, Search/Filter, Booking Modal, My Bookings, and Admin Panel.

## Local Setup

### 1. Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev
```
The backend runs on `http://localhost:4000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173`.

### 3. Running Tests
```bash
cd backend
npm test
```

## Test Report
All **18 integration tests** across 3 test suites (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`) pass:
- `tests/auth.test.ts`: 5/5 passed
- `tests/events.test.ts`: 8/8 passed
- `tests/bookings.test.ts`: 5/5 passed

## My AI Usage
- **AI Tool Used:** Antigravity (Google DeepMind)
- **How It Was Used:**
  - Scaffolded the TypeScript, Express, Prisma, and Vitest project structure.
  - Followed a strict Red-Green-Refactor TDD workflow: wrote failing Supertest integration tests first, verified failures, and then implemented the route handlers and middleware.
  - Generated the React + Tailwind CSS frontend components and API client.
- **Reflection:** Using AI in a structured TDD loop accelerated boilerplate creation while keeping every business rule verified by automated tests before implementation.
