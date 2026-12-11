from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.event import Event
from app.models.user import User


SAMPLE_EVENTS = [
    {
        "event_code": "EVT-TECH-2027",
        "name": "Software Craftsmanship & Clean Architecture Summit",
        "venue": "Bengaluru International Convention Centre",
        "category": "Technology",
        "description": (
            "A full-day gathering for software engineers exploring Test-Driven Development, "
            "domain modeling, clean architecture, and resilient distributed systems."
        ),
        "days_from_now": 12,
        "ticket_price": 49.0,
        "available_seats": 180,
    },
    {
        "event_code": "EVT-MUS-2027",
        "name": "Midnight Synthwave & Electronic Live",
        "venue": "Indiranagar Acoustic Arena",
        "category": "Music",
        "description": (
            "An immersive audio-visual live concert featuring analog synthesizers, "
            "projection mapping, and nocturnal ambient sets."
        ),
        "days_from_now": 18,
        "ticket_price": 35.0,
        "available_seats": 120,
    },
    {
        "event_code": "EVT-DES-2027",
        "name": "Design Systems & Accessibility Workshop",
        "venue": "Koramangala Studio Hub",
        "category": "Design",
        "description": (
            "Hands-on workshop on building inclusive design tokens, accessible React "
            "components, and scalable UI systems."
        ),
        "days_from_now": 25,
        "ticket_price": 29.0,
        "available_seats": 45,
    },
    {
        "event_code": "EVT-COM-2027",
        "name": "Late Night Stand-Up Comedy Showcase",
        "venue": "The Velvet Lounge",
        "category": "Comedy",
        "description": (
            "Five acclaimed touring comedians perform fresh material in an intimate "
            "theater setting with zero filters."
        ),
        "days_from_now": 7,
        "ticket_price": 22.0,
        "available_seats": 65,
    },
    {
        "event_code": "EVT-DATA-2027",
        "name": "Open-Source AI & Local LLMs Forum",
        "venue": "HSR Tech Park Auditorium",
        "category": "Technology",
        "description": (
            "Practical engineering talks on quantization, local inference, retrieval "
            "pipelines, and privacy-first developer tooling."
        ),
        "days_from_now": 32,
        "ticket_price": 60.0,
        "available_seats": 90,
    },
    {
        "event_code": "EVT-ART-2027",
        "name": "Contemporary Digital Art Exhibition",
        "venue": "Modern Art Pavilion",
        "category": "Arts",
        "description": (
            "Curated gallery evening showcasing generative installations, kinetic "
            "sculptures, and interactive light rooms."
        ),
        "days_from_now": 15,
        "ticket_price": 18.0,
        "available_seats": 8,
    },
]


def seed_development_data(db: Session) -> None:
    """Seed development-only admin account and sample upcoming events idempotently."""
    settings = get_settings()

    admin = db.query(User).filter(User.email == settings.SEED_ADMIN_EMAIL.lower()).first()
    if admin is None:
        admin = User(
            name=settings.SEED_ADMIN_NAME,
            email=settings.SEED_ADMIN_EMAIL.lower(),
            hashed_password=hash_password(settings.SEED_ADMIN_PASSWORD),
            role="admin",
        )
        db.add(admin)

    now = datetime.now(timezone.utc)
    for item in SAMPLE_EVENTS:
        existing_event = db.query(Event).filter(Event.event_code == item["event_code"]).first()
        if existing_event is None:
            event_dt = (now + timedelta(days=item["days_from_now"])).replace(
                hour=19, minute=0, second=0, microsecond=0
            )
            db.add(
                Event(
                    event_code=item["event_code"],
                    name=item["name"],
                    venue=item["venue"],
                    category=item["category"],
                    description=item["description"],
                    event_datetime=event_dt,
                    ticket_price=item["ticket_price"],
                    available_seats=item["available_seats"],
                )
            )

    db.commit()


def main() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_development_data(db)
        print("Development seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
