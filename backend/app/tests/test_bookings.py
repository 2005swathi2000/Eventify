from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from app.core.database import get_db
from app.models.event import Event
from main import create_app


def test_book_single_and_multiple_tickets_success(client, customer_headers, make_event, db_session):
    event = make_event(event_code="BOOK-1", ticket_price=45.5, available_seats=10)

    # 1 ticket
    r1 = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 1},
        headers=customer_headers,
    )
    assert r1.status_code == 201
    b1 = r1.json()
    assert b1["tickets"] == 1
    assert b1["total_price"] == 45.5
    assert b1["status"] == "confirmed"
    assert b1["event_id"] == event.id

    # Multiple tickets
    r2 = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=customer_headers,
    )
    assert r2.status_code == 201
    b2 = r2.json()
    assert b2["tickets"] == 3
    assert b2["total_price"] == 136.5

    db_session.expire_all()
    refreshed = db_session.query(Event).filter(Event.id == event.id).first()
    assert refreshed.available_seats == 6


def test_book_invalid_ticket_quantities_rejected(client, customer_headers, make_event, db_session):
    event = make_event(event_code="BOOK-INV", available_seats=10)

    for bad_qty in (0, -2, 1.5, 2.0, "2", None):
        resp = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": bad_qty},
            headers=customer_headers,
        )
        assert resp.status_code == 422, f"Expected 422 for tickets={bad_qty!r}, got {resp.status_code}"

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10


def test_book_insufficient_seats_and_sold_out_leaves_seats_unchanged(
    client, customer_headers, make_event, db_session
):
    event = make_event(event_code="BOOK-LOW", available_seats=3)

    r_excess = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 4},
        headers=customer_headers,
    )
    assert r_excess.status_code == 400
    assert "seat" in r_excess.json()["detail"].lower()

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 3

    sold_out = make_event(event_code="BOOK-ZERO", available_seats=0)
    r_sold_out = client.post(
        f"/api/events/{sold_out.id}/book",
        json={"tickets": 1},
        headers=customer_headers,
    )
    assert r_sold_out.status_code == 400
    assert "sold out" in r_sold_out.json()["detail"].lower()

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == sold_out.id).first().available_seats == 0


def test_book_past_event_rejected(client, customer_headers, make_event, db_session):
    past = make_event(event_code="BOOK-PAST", days_from_now=-1, available_seats=20)

    resp = client.post(
        f"/api/events/{past.id}/book",
        json={"tickets": 2},
        headers=customer_headers,
    )
    assert resp.status_code == 400
    assert "past" in resp.json()["detail"].lower()

    db_session.expire_all()
    assert db_session.query(Event).filter(Event.id == past.id).first().available_seats == 20


def test_historical_booking_price_unaffected_by_event_price_update(
    client, admin_headers, customer_headers, make_event
):
    event = make_event(event_code="PRICE-SNAP", ticket_price=50.0, available_seats=20)

    book_resp = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 2},
        headers=customer_headers,
    )
    assert book_resp.status_code == 201
    assert book_resp.json()["total_price"] == 100.0

    # Admin raises price from 50 to 120
    update_resp = client.put(
        f"/api/events/{event.id}",
        json={"ticket_price": 120.0},
        headers=admin_headers,
    )
    assert update_resp.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=customer_headers)
    assert my_bookings.status_code == 200
    assert len(my_bookings.json()) == 1
    assert my_bookings.json()[0]["total_price"] == 100.0


def test_user_can_only_view_own_bookings(
    client, customer_headers, second_customer_headers, make_event
):
    event = make_event(event_code="PRIV-1", available_seats=20)

    r1 = client.post(f"/api/events/{event.id}/book", json={"tickets": 2}, headers=customer_headers)
    assert r1.status_code == 201

    r2 = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 1},
        headers=second_customer_headers,
    )
    assert r2.status_code == 201

    b1 = client.get("/api/bookings/me", headers=customer_headers).json()
    b2 = client.get("/api/bookings/me", headers=second_customer_headers).json()

    assert len(b1) == 1
    assert b1[0]["tickets"] == 2
    assert len(b2) == 1
    assert b2[0]["tickets"] == 1


def test_add_seats_admin_only(client, admin_headers, customer_headers, make_event):
    event = make_event(event_code="SEATS-1", available_seats=5)

    r_cust = client.post(
        f"/api/events/{event.id}/add-seats",
        json={"seats": 10},
        headers=customer_headers,
    )
    assert r_cust.status_code == 403

    r_bad = client.post(
        f"/api/events/{event.id}/add-seats",
        json={"seats": 0},
        headers=admin_headers,
    )
    assert r_bad.status_code == 422

    r_admin = client.post(
        f"/api/events/{event.id}/add-seats",
        json={"seats": 15},
        headers=admin_headers,
    )
    assert r_admin.status_code == 200
    assert r_admin.json()["available_seats"] == 20


def test_concurrent_bookings_cannot_oversell(db_session_factory, make_event, customer_headers):
    event = make_event(event_code="RACE-1", available_seats=5, ticket_price=25.0)
    application = create_app()

    def _override_get_db():
        session = db_session_factory()
        try:
            yield session
        finally:
            session.close()

    application.dependency_overrides[get_db] = _override_get_db

    def attempt_booking(_idx: int):
        with TestClient(application) as thread_client:
            return thread_client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 2},
                headers=customer_headers,
            )

    with ThreadPoolExecutor(max_workers=8) as executor:
        responses = list(executor.map(attempt_booking, range(8)))

    successes = [r for r in responses if r.status_code == 201]
    failures = [r for r in responses if r.status_code == 400]

    # 5 seats total, 2 tickets each -> at most 2 bookings can succeed (4 seats), 6 must fail
    assert len(successes) == 2
    assert len(failures) == 6

    check_session = db_session_factory()
    try:
        refreshed = check_session.query(Event).filter(Event.id == event.id).first()
        assert refreshed.available_seats == 1
    finally:
        check_session.close()
