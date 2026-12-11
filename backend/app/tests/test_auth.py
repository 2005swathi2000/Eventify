from datetime import timedelta

from app.models.user import User


def test_register_success(client, db_session):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Johnson",
            "email": "alice@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Alice Johnson"
    assert data["email"] == "alice@example.com"
    assert data["role"] == "customer"
    assert "id" in data
    assert "created_at" in data
    assert "password" not in data
    assert "hashed_password" not in data

    user_in_db = db_session.query(User).filter(User.email == "alice@example.com").first()
    assert user_in_db is not None
    assert user_in_db.hashed_password != "StrongPassword123!"
    assert user_in_db.role == "customer"


def test_register_cannot_escalate_to_admin_role(client, db_session):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Mallory",
            "email": "mallory@example.com",
            "password": "StrongPassword123!",
            "role": "admin",
        },
    )
    assert response.status_code in (201, 400, 403, 422)
    user_in_db = db_session.query(User).filter(User.email == "mallory@example.com").first()
    if user_in_db is not None:
        assert user_in_db.role == "customer"


def test_register_duplicate_email_returns_409(client):
    payload = {
        "name": "Alice Johnson",
        "email": "dup@example.com",
        "password": "StrongPassword123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 409
    assert "email" in second.json()["detail"].lower()


def test_register_invalid_payload_returns_422(client):
    # Invalid email
    r1 = client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "not-an-email", "password": "StrongPassword123!"},
    )
    assert r1.status_code == 422

    # Short password
    r2 = client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "bob@example.com", "password": "123"},
    )
    assert r2.status_code == 422

    # Blank name
    r3 = client.post(
        "/api/auth/register",
        json={"name": "   ", "email": "bob@example.com", "password": "StrongPassword123!"},
    )
    assert r3.status_code == 422


def test_login_success(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Charlie",
            "email": "charlie@example.com",
            "password": "MySecretPassword1!",
        },
    )

    response = client.post(
        "/api/auth/login",
        json={"email": "charlie@example.com", "password": "MySecretPassword1!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "charlie@example.com"
    assert data["user"]["role"] == "customer"


def test_login_incorrect_password_returns_401(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Charlie",
            "email": "charlie2@example.com",
            "password": "CorrectPassword1!",
        },
    )

    response = client.post(
        "/api/auth/login",
        json={"email": "charlie2@example.com", "password": "WrongPassword!"},
    )
    assert response.status_code == 401


def test_login_nonexistent_user_returns_401(client):
    response = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "SomePassword1!"},
    )
    assert response.status_code == 401


def test_invalid_and_expired_tokens_rejected(client):
    # Missing token
    r_missing = client.get("/api/auth/me")
    assert r_missing.status_code == 401

    # Garbage token
    r_bad = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert r_bad.status_code == 401

    # Expired token
    from app.core.security import create_access_token

    expired_token = create_access_token(
        subject="1",
        extra_claims={"role": "customer"},
        expires_delta=timedelta(minutes=-5),
    )
    r_expired = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert r_expired.status_code == 401


def test_valid_token_returns_current_user_and_admin_check(client, db_session):
    from app.core.dependencies import require_admin
    from app.core.exceptions import ForbiddenError
    from app.core.security import hash_password

    # Register customer and fetch /api/auth/me
    client.post(
        "/api/auth/register",
        json={
            "name": "Dana",
            "email": "dana@example.com",
            "password": "DanaPassword1!",
        },
    )
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "dana@example.com", "password": "DanaPassword1!"},
    )
    token = login_resp.json()["access_token"]
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "dana@example.com"

    # Customer cannot pass admin dependency
    customer = db_session.query(User).filter(User.email == "dana@example.com").first()
    try:
        require_admin(customer)
        assert False, "Expected ForbiddenError for customer"
    except ForbiddenError as exc:
        assert exc.status_code == 403

    # Admin passes admin dependency
    admin = User(
        name="Admin User",
        email="admin@example.com",
        hashed_password=hash_password("AdminPass123!"),
        role="admin",
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)

    assert require_admin(admin).id == admin.id
