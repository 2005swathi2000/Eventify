from app.core.seed import seed_development_data
from app.models.event import Event
from app.models.user import User


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_seed_development_data_is_idempotent(client, db_session):
    from app.core.config import get_settings

    seed_development_data(db_session)
    first_events = db_session.query(Event).count()
    first_admins = db_session.query(User).filter(User.role == "admin").count()
    assert first_events >= 5
    assert first_admins == 1

    # Seeded admin can authenticate via /api/auth/login
    settings = get_settings()
    login_resp = client.post(
        "/api/auth/login",
        json={"email": settings.SEED_ADMIN_EMAIL, "password": settings.SEED_ADMIN_PASSWORD},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["role"] == "admin"

    # Running a second time does not duplicate data
    seed_development_data(db_session)
    assert db_session.query(Event).count() == first_events
    assert db_session.query(User).filter(User.role == "admin").count() == 1


def test_search_validation_errors(client):
    r_bad_date = client.get("/api/events/search", params={"start_date": "not-a-date"})
    assert r_bad_date.status_code == 400

    r_inverted_dates = client.get(
        "/api/events/search",
        params={"start_date": "2027-05-10", "end_date": "2027-05-01"},
    )
    assert r_inverted_dates.status_code == 400

    r_inverted_price = client.get(
        "/api/events/search",
        params={"min_price": 100, "max_price": 20},
    )
    assert r_inverted_price.status_code == 400
