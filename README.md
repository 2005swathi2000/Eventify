# Eventify — Full-Stack Event Ticket Booking System

Eventify is a full-stack event discovery and transactional ticket booking platform built for the **Incubyte Software Craftsperson Apprenticeship** assessment. It combines a layered **FastAPI + SQLAlchemy + SQLite** backend with a responsive **React + TypeScript + Tailwind CSS** single-page application, engineered using **Test-Driven Development (Red-Green-Refactor)** and strict concurrency-safe transaction handling.

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Database Schema](#database-schema)
- [API Documentation](#api-documentation)
- [Setup & Running Locally (Windows PowerShell)](#setup--running-locally-windows-powershell)
- [Running Automated Tests](#running-automated-tests)
- [Test Results & Coverage](#test-results--coverage)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)
- [Future Improvements](#future-improvements)

---

## Features

### Customer Experience
- **Upcoming Events Dashboard**: Displays upcoming events sorted chronologically, excluding events that have already started.
- **Multi-Criteria Search & Filtering**: Filter simultaneously by event name, venue, category, start/end date range, and min/max ticket price.
- **Event Details & Live Reservation**: View full event details, remaining seats, live total calculation, strict whole-integer ticket validation (`>= 1`), and instant booking confirmation receipts.
- **My Bookings & Self-Service Cancellation**: View personal booking history with immutable booking-time total price snapshots, booking ID, status badges (`confirmed` / `cancelled`), and single-use cancellation before the event starts.

### Admin Experience
- **Role-Based Admin Console (`/admin`)**: Strictly protected by JWT + admin role checks on both backend and frontend.
- **Full Event Lifecycle**: Create events (enforcing unique `event_code` with `409 Conflict`), edit event details/pricing without altering historical booking totals, delete events, and top up capacity via `add-seats`.

### Security & Data Integrity
- **Bcrypt Password Hashing & Stateless JWT**: Never stores plaintext passwords or persists passwords in browser storage; handles token expiration cleanly.
- **Locked Public Registration**: Public registration always creates `customer` accounts; admin provisioning uses a controlled development seed script or environment variables.
- **Race-Condition Prevention**: Uses SQLite `WAL` mode, `busy_timeout=30000`, `BEGIN IMMEDIATE` write transactions, and atomic conditional SQL `UPDATE` statements (`WHERE available_seats >= tickets` / `WHERE status = 'confirmed'`) to prevent overselling and double-cancellation seat inflation.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 6, Axios, Lucide React |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2, Pydantic v2, PyJWT, bcrypt, Uvicorn |
| **Database** | Persistent SQLite (`eventify.db`) with `UTCDateTime` timezone-aware handling |
| **Testing** | Pytest, `pytest-cov`, HTTPX (`TestClient`), Vitest, React Testing Library, jsdom |
| **API Docs** | Built-in Swagger UI (`/docs`) and ReDoc (`/redoc`) |

---

## Architecture Overview

```text
eventify/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (HTTP layer only)
│   │   ├── core/           # Config, DB engine, dependencies, security, exceptions, dev seed
│   │   ├── models/         # SQLAlchemy ORM models (User, Event, Booking)
│   │   ├── repositories/   # Database persistence & query layer
│   │   ├── schemas/        # Pydantic v2 request/response validation schemas
│   │   ├── services/       # Business rules & atomic transaction orchestration
│   │   └── tests/          # Pytest test suite (persistent temp SQLite per test)
│   ├── main.py             # FastAPI application entrypoint
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     # EventCard, EventFilters, ProtectedRoute, alerts & states
│   │   ├── context/        # AuthContext (JWT lifecycle & role state)
│   │   ├── hooks/          # useAuth hook
│   │   ├── layouts/        # Responsive MainLayout with dark navy/violet navbar
│   │   ├── pages/          # Dashboard, Login, Register, EventDetails, MyBookings, AdminDashboard
│   │   ├── services/       # Typed Axios client & API modules
│   │   ├── tests/          # Vitest + React Testing Library suites
│   │   ├── types/          # Shared TypeScript interfaces
│   │   └── utils/          # Date & currency formatters
│   ├── package.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── prompts/                # AI prompt transparency & conversation export instructions
├── screenshots/            # Verified screenshots of the running application
├── TEST_REPORT.md          # Detailed actual test & coverage report
├── README.md
└── .gitignore
```

Business logic is cleanly separated from HTTP routes across **API → Service → Repository → Model**, keeping route handlers thin and services straightforward to unit- and integration-test.

---

## Database Schema

### `users`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key |
| `name` | `VARCHAR(120)` | Not Null |
| `email` | `VARCHAR(255)` | Unique, Indexed, Not Null |
| `hashed_password` | `VARCHAR(255)` | Not Null |
| `role` | `VARCHAR(20)` | Not Null (`customer` or `admin`) |
| `created_at` | `DATETIME` | Timezone-aware UTC, Not Null |

### `events`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key |
| `event_code` | `VARCHAR(50)` | Unique, Indexed, Not Null |
| `name` | `VARCHAR(200)` | Indexed, Not Null |
| `venue` | `VARCHAR(200)` | Indexed, Not Null |
| `category` | `VARCHAR(100)` | Indexed, Not Null |
| `description` | `TEXT` | Not Null |
| `event_datetime` | `DATETIME` | Timezone-aware UTC, Indexed, Not Null |
| `ticket_price` | `FLOAT` | Not Null (`>= 0`) |
| `available_seats` | `INTEGER` | Not Null (`>= 0`) |
| `created_at` | `DATETIME` | Timezone-aware UTC, Not Null |
| `updated_at` | `DATETIME` | Timezone-aware UTC, Not Null |

### `bookings`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key |
| `user_id` | `INTEGER` | FK → `users.id` (`ON DELETE CASCADE`), Indexed |
| `event_id` | `INTEGER` | FK → `events.id` (`ON DELETE CASCADE`), Indexed |
| `tickets` | `INTEGER` | Not Null (`>= 1`) |
| `total_price` | `FLOAT` | Snapshot at booking time, Not Null |
| `booked_at` | `DATETIME` | Timezone-aware UTC, Not Null |
| `status` | `VARCHAR(20)` | Not Null (`confirmed` or `cancelled`), Indexed |

---

## API Documentation

Interactive OpenAPI documentation is available when the backend is running at:
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

### Authentication Endpoints
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new customer (`role` locked to `customer`) | `201`, `409`, `422` |
| `POST` | `/api/auth/login` | Public | Authenticate user and return Bearer JWT | `200`, `401`, `422` |
| `GET` | `/api/auth/me` | Bearer | Retrieve current authenticated user profile | `200`, `401` |

### Event Endpoints
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Public | List upcoming events (`include_past=true` optional) | `200` |
| `GET` | `/api/events/search` | Public | Search by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, `max_price` | `200`, `400` |
| `GET` | `/api/events/{id}` | Public | Retrieve single event details | `200`, `404` |
| `POST` | `/api/events` | Admin | Create a new event (unique `event_code`) | `201`, `401`, `403`, `409`, `422` |
| `PUT` | `/api/events/{id}` | Admin | Update event details | `200`, `401`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/events/{id}` | Admin | Delete an event | `204`, `401`, `403`, `404` |

### Booking & Seat Management Endpoints
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/events/{id}/book` | Bearer | Atomically book integer tickets (`>= 1`) | `201`, `400`, `401`, `404`, `422` |
| `POST` | `/api/events/{id}/add-seats` | Admin | Increase `available_seats` for an event | `200`, `401`, `403`, `404`, `422` |
| `GET` | `/api/bookings/me` | Bearer | List bookings belonging to authenticated user | `200`, `401` |
| `POST` | `/api/bookings/{id}/cancel` | Owner | Cancel booking before start and restore seats once | `200`, `400`, `401`, `403`, `404` |

---

## Setup & Running Locally (Windows PowerShell)

### 1. Backend Setup

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

### 2. Environment Variables (`backend/.env`)

Configure `backend/.env` (never commit `.env` to Git):

```env
APP_NAME=Eventify API
DEBUG=true
DATABASE_URL=sqlite:///./eventify.db
SECRET_KEY=replace-with-a-strong-random-secret-at-least-32-chars
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SEED_ADMIN_NAME=Eventify Admin
SEED_ADMIN_EMAIL=admin@eventify.com
SEED_ADMIN_PASSWORD=Admin@Eventify123!
ENABLE_DEV_SEED=true
```

### 3. Database Initialization & Admin Account Seeding

Tables are initialized automatically on FastAPI startup via SQLAlchemy (`init_db()`). To explicitly initialize the persistent `eventify.db` file and seed the development-only admin account + sample upcoming events:

```powershell
cd backend
.\venv\Scripts\python.exe -m app.core.seed
```

> **Security Note**: Public `/api/auth/register` never accepts or assigns the `admin` role. Admin accounts can only be provisioned via the development seed script (`app/core/seed.py`) or direct database administration.

### 4. Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

### 5. Running Both Servers

Open **Terminal 1 (Backend)**:

```powershell
cd backend
.\venv\Scripts\uvicorn.exe main:app --reload --host 127.0.0.1 --port 8000
```

Open **Terminal 2 (Frontend)**:

```powershell
cd frontend
npm run dev
```

Visit the app at **`http://localhost:5173`** and Swagger UI at **`http://127.0.0.1:8000/docs`**.

---

## Running Automated Tests

### Backend Tests (`pytest`)

```powershell
cd backend
.\venv\Scripts\pytest.exe --cov=app --cov-report=term-missing -v
```

### Frontend Tests (`Vitest` & Production Build)

```powershell
cd frontend
npm run test:coverage
npm run build
```

---

## Test Results & Coverage

All numbers below come directly from actual command runs (see [TEST_REPORT.md](TEST_REPORT.md) for full module-by-module tables):

- **Backend (`pytest`)**: **34 passed, 0 failed** in `33.97s` — **96% total coverage** across `backend/app/` (`100%` on API routes, models, security, exceptions, and `auth_service`; `90%` on `booking_service` including multi-threaded concurrency tests).
- **Frontend (`vitest`)**: **14 passed, 0 failed** across 4 test files in `13.70s` — **84.59% overall V8 statement/line coverage** (`90.44%` across pages, `98.33%` across components).
- **End-to-End Browser Verification**: Verified in headless Google Chrome against live FastAPI + SQLite + React/Vite across all customer and admin journeys with **0 SPA console errors**.

---

## Screenshots

### Events Discovery Dashboard
![Events Dashboard](screenshots/01-events-dashboard.png)

### Customer Registration & Sign In
| Registration | Login |
| :---: | :---: |
| ![Registration Page](screenshots/02-register.png) | ![Login Page](screenshots/03-login.png) |

### Event Details & Booking Confirmation
![Event Details and Booking Confirmation](screenshots/04-event-details-booking.png)

### My Bookings & Cancellation
![My Bookings Page](screenshots/05-my-bookings.png)

### Admin Dashboard
![Admin Dashboard](screenshots/06-admin-dashboard.png)

### Swagger UI API Documentation
![Swagger UI](screenshots/07-swagger-ui.png)

---

## My AI Usage

- **AI Assistant Used**: I used **Google Antigravity** as my AI coding assistant during this project.
- **How AI Assisted**:
  - Helped scaffold the layered FastAPI + React/TypeScript project structure (`api/`, `services/`, `repositories/`, `schemas/`, `models/`, and React pages/components).
  - Assisted in writing initial Red-phase Pytest and Vitest test suites, Tailwind UI layouts, and boilerplate TypeScript API clients.
  - Helped diagnose subtle integration bugs discovered during automated and browser testing.
- **Decisions Made and Verified Independently**:
  - Enforced SQLite concurrency safety using `PRAGMA journal_mode=WAL`, `PRAGMA busy_timeout=30000`, `BEGIN IMMEDIATE` write transactions, and atomic conditional SQL `UPDATE` statements (`WHERE available_seats >= tickets` and `WHERE status = 'confirmed'`), verified with multi-threaded Pytest race-condition tests.
  - Enforced strict integer validation (`require_strict_int`) on ticket and seat quantities after observing that Pydantic's JSON mode otherwise accepted whole floats like `2.0`.
  - Designed the timezone-aware `UTCDateTime` SQLAlchemy `TypeDecorator` so SQLite datetimes consistently compare cleanly in UTC.
  - Verified live end-to-end flows in a real browser, which caught and resolved a `.local` seed email rejection by `email-validator` (`admin@eventify.local` → `admin@eventify.com`).
- **Code Review Process**:
  - Reviewed every generated file, verified strict separation of business logic from route handlers, checked that passwords are never persisted in `localStorage` or returned in API responses, and verified every business rule through failing-first tests before accepting implementations.
- **Benefits and Limitations**:
  - *Benefits*: Accelerated full-stack scaffolding, comprehensive edge-case test generation, and rapid UI iteration.
  - *Limitations*: Initial AI-generated schemas and seed defaults overlooked edge cases like Pydantic's JSON float coercion (`2.0`) and RFC special-use domain validation (`.local`), confirming why strict TDD and real end-to-end execution remain essential.

---

## Future Improvements

- Migrate database migrations to **Alembic** for versioned production schema evolution.
- Add pagination and sorting options to `/api/events` and `/api/bookings/me`.
- Support PostgreSQL (`psycopg`) via `DATABASE_URL` for multi-instance cloud deployment.
- Add downloadable PDF/QR e-tickets and email notifications upon booking confirmation or cancellation.
