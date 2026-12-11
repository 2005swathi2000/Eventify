from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.core.database import get_db
from app.models.booking import Booking
from app.models.event import Event
from main import create_app


def test_valid_cancellation_restores_seats(client, customer_headers, make_event, db_session):
    event = make_event(event_code="CAN-1", available_seats=10, ticket_price=60.0)
    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 4},
        headers=customer_headers,
    )
    assert book_resp.status_code == 201
    booking_id = book_resp.json()["id"]

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 6

    cancel_resp = client.post(f"/api/bookings/{booking_id}/cancel", headers=customer_headers)
    assert cancel_resp.status_code == 200
    data = cancel_resp.json()
    assert data["id"] == booking_id
    assert data["status"] == "cancelled"

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10


def test_unauthorized_cancellation_returns_403(
    client, customer_headers, second_customer_headers, admin_headers, make_event, db_session
):
    event = make_event(event_code="CAN-AUTH", available_seats=10)
    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 2},
        headers=customer_headers,
    )
    booking_id = book_resp.json()["id"]

    # Another customer cannot cancel
    r_other = client.post(f"/api/bookings/{booking_id}/cancel", headers=second_customer_headers)
    assert r_other.status_code == 403

    # Admin who is not the owner also cannot cancel another user's booking
    r_admin = client.post(f"/api/bookings/{booking_id}/cancel", headers=admin_headers)
    assert r_admin.status_code == 403

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 8
    assert db_session.query(Booking).filter(Booking.id == booking_id).first().status == "confirmed"


def test_cancel_after_event_starts_rejected(client, customer_headers, make_event, db_session):
    event = make_event(event_code="CAN-PAST", days_from_now=5, available_seats=10)
    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=customer_headers,
    )
    booking_id = book_resp.json()["id"]

    # Simulate time passing so event has already started
    ev_in_db = db_session.query(Event).filter(Event.id == event.id).first()
    ev_in_db.event_datetime = datetime.now(timezone.utc) - timedelta(minutes=10)
    db_session.commit()

    cancel_resp = client.post(f"/api/bookings/{booking_id}/cancel", headers=customer_headers)
    assert cancel_resp.status_code == 400
    assert "started" in cancel_resp.json()["detail"].lower()

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 7
    assert db_session.query(Booking).filter(Booking.id == booking_id).first().status == "confirmed"


def test_double_cancellation_rejected_and_seats_restored_once(
    client, customer_headers, make_event, db_session
):
    event = make_event(event_code="CAN-DBL", available_seats=10)
    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 4},
        headers=customer_headers,
    )
    booking_id = book_resp.json()["id"]

    first_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=customer_headers)
    assert first_cancel.status_code == 200
    assert first_cancel.json()["status"] == "cancelled"

    second_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=customer_headers)
    assert second_cancel.status_code == 400
    assert "already cancelled" in second_cancel.json()["detail"].lower()

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10


def test_cancel_nonexistent_booking_returns_404(client, customer_headers):
    resp = client.post("/api/bookings/99999/cancel", headers=customer_headers)
    assert resp.status_code == 404


def test_concurrent_cancellations_restore_seats_only_once(
    client, db_session_factory, make_event, customer_headers
):
    event = make_event(event_code="CAN-RACE", available_seats=10)
    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=customer_headers,
    )
    booking_id = book_resp.json()["id"]

    application = create_app()

    def _override_get_db():
        session = db_session_factory()
        try:
            yield session
        finally:
            session.close()

    application.dependency_overrides[get_db] = _override_get_db

    def attempt_cancel(_idx: int):
        with TestClient(application) as thread_client:
            return thread_client.post(
                f"/api/bookings/{booking_id}/cancel",
                headers=customer_headers,
            )

    with ThreadPoolExecutor(max_workers=5) as executor:
        responses = list(executor.map(attempt_cancel, range(5)))

    successes = [r for r in responses if r.status_code == 200]
    failures = [r for r in responses if r.status_code == 400]
    assert len(successes) == 1
    assert len(failures) == 4

    check_session = db_session_factory()
    try:
        refreshed = check_session.query(Event).filter(Event.id == event.id).first()
        assert refreshed.available_seats == 10
    finally:
        check_session.close()
