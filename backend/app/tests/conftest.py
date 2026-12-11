from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import Base, create_db_engine, get_db
from app.core.security import create_access_token, hash_password
from app.models.event import Event
from app.models.user import User
from main import create_app


@pytest.fixture()
def db_engine(tmp_path: Path):
    """Create a persistent file-based SQLite engine for each test."""
    db_file = tmp_path / "test_eventify.db"
    engine = create_db_engine(f"sqlite:///{db_file.as_posix()}")
    from app.models import booking, event, user  # noqa: F401

    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture()
def db_session_factory(db_engine):
    return sessionmaker(autocommit=False, autoflush=False, bind=db_engine)


@pytest.fixture()
def db_session(db_session_factory) -> Generator[Session, None, None]:
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session_factory) -> Generator[TestClient, None, None]:
    application = create_app()

    def _override_get_db():
        session = db_session_factory()
        try:
            yield session
        finally:
            session.close()

    application.dependency_overrides[get_db] = _override_get_db
    with TestClient(application) as test_client:
        yield test_client


@pytest.fixture()
def admin_user(db_session: Session) -> User:
    user = User(
        name="Admin User",
        email="admin@eventify.test",
        hashed_password=hash_password("AdminPass123!"),
        role="admin",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def customer_user(db_session: Session) -> User:
    user = User(
        name="Customer One",
        email="customer1@eventify.test",
        hashed_password=hash_password("CustomerPass123!"),
        role="customer",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def second_customer_user(db_session: Session) -> User:
    user = User(
        name="Customer Two",
        email="customer2@eventify.test",
        hashed_password=hash_password("CustomerPass123!"),
        role="customer",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def auth_headers_for(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        extra_claims={"role": user.role, "email": user.email},
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(admin_user: User) -> dict[str, str]:
    return auth_headers_for(admin_user)


@pytest.fixture()
def customer_headers(customer_user: User) -> dict[str, str]:
    return auth_headers_for(customer_user)


@pytest.fixture()
def second_customer_headers(second_customer_user: User) -> dict[str, str]:
    return auth_headers_for(second_customer_user)


@pytest.fixture()
def make_event(db_session: Session):
    def _make_event(
        *,
        event_code: str = "EVT-100",
        name: str = "Tech Summit 2027",
        venue: str = "Grand Arena",
        category: str = "Technology",
        description: str = "Annual technology conference.",
        days_from_now: int = 10,
        event_datetime: datetime | None = None,
        ticket_price: float = 50.0,
        available_seats: int = 100,
    ) -> Event:
        dt = event_datetime or (datetime.now(timezone.utc) + timedelta(days=days_from_now))
        ev = Event(
            event_code=event_code,
            name=name,
            venue=venue,
            category=category,
            description=description,
            event_datetime=dt,
            ticket_price=ticket_price,
            available_seats=available_seats,
        )
        db_session.add(ev)
        db_session.commit()
        db_session.refresh(ev)
        return ev

    return _make_event
