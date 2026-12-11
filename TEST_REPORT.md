# Eventify — Automated Test & Verification Report

All results below were recorded from actual local test executions on **Windows 11** after the final code edits.

---

## 1. Backend Test Suite (`pytest`)

Command executed in `backend/`:

```powershell
.\venv\Scripts\pytest.exe --cov=app --cov-report=term-missing -v
```

### Summary

- **Total Tests**: 34 passed, 0 failed
- **Duration**: 33.97s
- **Overall Coverage**: **96%** (`1165` statements, `47` missed)
- **Database Mode**: Persistent file-based SQLite per test (`tmp_path / "test_eventify.db"`), never in-memory.

### Test Modules

| Test File | Scope Covered | Result |
| :--- | :--- | :--- |
| `app/tests/test_auth.py` | Registration, role-escalation block, duplicate email `409`, payload validation `422`, JWT login, wrong password/unknown email `401`, expired/malformed token `401`, `require_admin` `403` | 9 passed |
| `app/tests/test_events.py` | Admin create/update/delete, RBAC `401`/`403`, duplicate `event_code` on create & update `409`, past event exclusion, search by name/venue/category/date/price & combined filters | 8 passed |
| `app/tests/test_bookings.py` | Single/multi-ticket booking, strict int validation (`0`, `-2`, `1.5`, `2.0`, `"2"`, `None`), insufficient seats/sold-out/past event `400`, price snapshot immutability, user isolation on `/bookings/me`, admin `add-seats`, 8-thread concurrency race-condition check | 8 passed |
| `app/tests/test_cancellations.py` | Valid cancellation restoring seats, owner-only enforcement (`403`), post-start rejection (`400`), double cancellation guard (`400`), 5-thread concurrent cancellation test restoring seats exactly once | 6 passed |
| `app/tests/test_seed_and_edge_cases.py` | Health endpoint, idempotent dev seeding + seeded admin login, search boundary validation errors | 3 passed |

### Backend Coverage Breakdown

| Module | Coverage |
| :--- | :--- |
| `app/api/auth.py`, `app/api/bookings.py`, `app/api/events.py` | 100% |
| `app/models/user.py`, `app/models/event.py`, `app/models/booking.py` | 100% |
| `app/services/auth_service.py` | 100% |
| `app/services/booking_service.py` | 90% |
| `app/services/event_service.py` | 88% |
| `app/repositories/event_repository.py`, `user_repository.py` | 100% |
| `app/repositories/booking_repository.py` | 89% |
| `app/core/security.py`, `exceptions.py`, `config.py` | 100% |
| **Total (`app/`)** | **96%** |

---

## 2. Frontend Test Suite (`Vitest` + React Testing Library)

Command executed in `frontend/`:

```powershell
npm run test:coverage
```

### Summary

- **Test Files**: 4 passed (4)
- **Total Tests**: 14 passed, 0 failed
- **Duration**: 13.70s
- **Overall Coverage (V8)**: **84.59%** statements / **84.59%** lines (`90.44%` across `src/pages`, `98.33%` across `src/components`)

### Test Modules

| Test File | Scope Covered | Result |
| :--- | :--- | :--- |
| `src/tests/auth.test.tsx` | Registration, duplicate email error alert, login & password non-persistence in `localStorage`, protected route redirects, customer blocked from `/admin`, expired JWT cleanup | 6 passed |
| `src/tests/events.test.tsx` | Loading spinner, upcoming events rendering, API error alert, multi-filter search + reset, empty state | 4 passed |
| `src/tests/bookings.test.tsx` | Decimal ticket validation, live total calculation, booking confirmation receipt + seat update, My Bookings listing, eligible-only cancellation | 2 passed |
| `src/tests/admin.test.tsx` | Admin form validation, create event, edit event, add seats, delete event | 2 passed |

### Production Type-Check & Bundle (`tsc -b && vite build`)

- Exited with code `0` (`dist/assets/index-2imA_uSb.js` built in `10.45s`).

---

## 3. End-to-End Live Browser Verification (Headless Google Chrome)

Executed against live FastAPI (`http://127.0.0.1:8000`) + Vite (`http://localhost:5173`) backed by persistent `backend/eventify.db`:

1. Loaded landing dashboard with 6 seeded upcoming events and verified category filtering + reset.
2. Registered a new customer account via `/register` and verified redirect to `/login`.
3. Signed in as customer, verified customer navbar (without Admin Dashboard link).
4. Booked 2 tickets on an event, verified confirmation receipt (`Booking #2`, `$44.00`) and remaining seat decrement (`65 -> 63`).
5. Verified reservation in `/bookings` and cancelled it, confirming status transition to `cancelled` and seat restoration.
6. Signed out, signed in as seeded admin (`admin@eventify.com`), verified `/admin` console.
7. Created `EVT-QA-2027`, added 10 seats (`50 -> 60`), and deleted the test event.
8. Verified **0 SPA console errors** and **0 uncaught page errors**.
