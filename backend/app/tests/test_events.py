from datetime import datetime, timedelta, timezone


def _future_iso(days: int = 14) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def test_create_event_admin_success(client, admin_headers):
    payload = {
        "event_code": "CONF-2027",
        "name": "Global AI & Craft Conference",
        "venue": "Bengaluru Convention Center",
        "category": "Technology",
        "description": "Deep dives into software craftsmanship and architecture.",
        "event_datetime": _future_iso(20),
        "ticket_price": 120.0,
        "available_seats": 250,
    }
    response = client.post("/api/events", json=payload, headers=admin_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["event_code"] == "CONF-2027"
    assert data["name"] == payload["name"]
    assert data["available_seats"] == 250
    assert data["ticket_price"] == 120.0
    assert "id" in data
    assert "created_at" in data
    assert "updated_at" in data


def test_create_event_requires_admin(client, customer_headers):
    payload = {
        "event_code": "CUST-001",
        "name": "Unauthorized Event",
        "venue": "Nowhere",
        "category": "Music",
        "description": "Should fail.",
        "event_datetime": _future_iso(10),
        "ticket_price": 30.0,
        "available_seats": 50,
    }
    r_unauth = client.post("/api/events", json=payload)
    assert r_unauth.status_code == 401

    r_cust = client.post("/api/events", json=payload, headers=customer_headers)
    assert r_cust.status_code == 403


def test_create_event_duplicate_code_returns_409(client, admin_headers, make_event):
    make_event(event_code="DUP-CODE-1")
    payload = {
        "event_code": "DUP-CODE-1",
        "name": "Another Event",
        "venue": "City Hall",
        "category": "Workshop",
        "description": "Duplicate code check.",
        "event_datetime": _future_iso(15),
        "ticket_price": 45.0,
        "available_seats": 40,
    }
    response = client.post("/api/events", json=payload, headers=admin_headers)
    assert response.status_code == 409
    assert "event code" in response.json()["detail"].lower()


def test_create_event_invalid_payload_returns_422(client, admin_headers):
    bad_payload = {
        "event_code": "",
        "name": "Invalid Event",
        "venue": "Hall A",
        "category": "Music",
        "description": "Negative price and seats.",
        "event_datetime": _future_iso(5),
        "ticket_price": -10.0,
        "available_seats": -5,
    }
    response = client.post("/api/events", json=bad_payload, headers=admin_headers)
    assert response.status_code == 422


def test_update_event_and_duplicate_code_guard(client, admin_headers, customer_headers, make_event):
    ev1 = make_event(event_code="EVT-1", name="First Event", ticket_price=50.0)
    ev2 = make_event(event_code="EVT-2", name="Second Event", ticket_price=75.0)

    # Customer cannot update
    r_cust = client.put(
        f"/api/events/{ev1.id}",
        json={"name": "Hacked"},
        headers=customer_headers,
    )
    assert r_cust.status_code == 403

    # Admin updating ev1 keeping its own event_code succeeds
    r_self = client.put(
        f"/api/events/{ev1.id}",
        json={"event_code": "EVT-1", "name": "First Event Updated", "ticket_price": 65.0},
        headers=admin_headers,
    )
    assert r_self.status_code == 200
    assert r_self.json()["name"] == "First Event Updated"
    assert r_self.json()["ticket_price"] == 65.0

    # Admin updating ev2 to use ev1's event_code returns 409
    r_dup = client.put(
        f"/api/events/{ev2.id}",
        json={"event_code": "EVT-1"},
        headers=admin_headers,
    )
    assert r_dup.status_code == 409


def test_delete_event_admin_only(client, admin_headers, customer_headers, make_event):
    ev = make_event(event_code="DEL-1")

    r_cust = client.delete(f"/api/events/{ev.id}", headers=customer_headers)
    assert r_cust.status_code == 403

    r_admin = client.delete(f"/api/events/{ev.id}", headers=admin_headers)
    assert r_admin.status_code in (200, 204)

    r_get = client.get(f"/api/events/{ev.id}")
    assert r_get.status_code == 404

    r_missing = client.delete(f"/api/events/{ev.id}", headers=admin_headers)
    assert r_missing.status_code == 404


def test_list_upcoming_events_excludes_past_events(client, make_event):
    make_event(event_code="PAST-1", name="Past Concert", days_from_now=-3)
    make_event(event_code="FUT-2", name="Later Jazz Night", days_from_now=20)
    make_event(event_code="FUT-1", name="Sooner Jazz Night", days_from_now=5)

    response = client.get("/api/events")
    assert response.status_code == 200
    events = response.json()
    codes = [e["event_code"] for e in events]
    assert "PAST-1" not in codes
    assert codes == ["FUT-1", "FUT-2"]


def test_search_events_all_filters_and_combined(client, make_event):
    now = datetime.now(timezone.utc)
    make_event(
        event_code="M-1",
        name="Midnight Synthwave",
        venue="Echo Arena",
        category="Music",
        event_datetime=now + timedelta(days=5),
        ticket_price=40.0,
    )
    make_event(
        event_code="M-2",
        name="Indie Acoustic Night",
        venue="Blue Note Club",
        category="Music",
        event_datetime=now + timedelta(days=12),
        ticket_price=90.0,
    )
    make_event(
        event_code="T-1",
        name="Cloud Native Summit",
        venue="Echo Arena",
        category="Technology",
        event_datetime=now + timedelta(days=25),
        ticket_price=150.0,
    )
    make_event(
        event_code="PAST-SEARCH",
        name="Past Synthwave",
        venue="Echo Arena",
        category="Music",
        event_datetime=now - timedelta(days=2),
        ticket_price=40.0,
    )

    # By name
    r_name = client.get("/api/events/search", params={"name": "synthwave"})
    assert r_name.status_code == 200
    assert [e["event_code"] for e in r_name.json()] == ["M-1"]

    # By venue
    r_venue = client.get("/api/events/search", params={"venue": "echo"})
    assert {e["event_code"] for e in r_venue.json()} == {"M-1", "T-1"}

    # By category
    r_cat = client.get("/api/events/search", params={"category": "music"})
    assert {e["event_code"] for e in r_cat.json()} == {"M-1", "M-2"}

    # By date range
    start_str = (now + timedelta(days=10)).date().isoformat()
    end_str = (now + timedelta(days=20)).date().isoformat()
    r_dates = client.get(
        "/api/events/search",
        params={"start_date": start_str, "end_date": end_str},
    )
    assert [e["event_code"] for e in r_dates.json()] == ["M-2"]

    # By price range
    r_price = client.get(
        "/api/events/search",
        params={"min_price": 50, "max_price": 120},
    )
    assert [e["event_code"] for e in r_price.json()] == ["M-2"]

    # Combined filters
    r_combo = client.get(
        "/api/events/search",
        params={
            "venue": "Echo Arena",
            "category": "Technology",
            "min_price": 100,
            "max_price": 200,
        },
    )
    assert [e["event_code"] for e in r_combo.json()] == ["T-1"]
