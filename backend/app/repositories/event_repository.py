from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.models.event import Event


class EventRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, event_id: int) -> Optional[Event]:
        return self.db.query(Event).filter(Event.id == event_id).first()

    def get_by_code(self, event_code: str) -> Optional[Event]:
        return self.db.query(Event).filter(Event.event_code == event_code.strip().upper()).first()

    def create(self, **kwargs) -> Event:
        event = Event(**kwargs)
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def update(self, event: Event, updates: dict) -> Event:
        for key, value in updates.items():
            setattr(event, key, value)
        event.updated_at = utc_now()
        self.db.commit()
        self.db.refresh(event)
        return event

    def delete(self, event: Event) -> None:
        self.db.delete(event)
        self.db.commit()

    def list_events(self, *, include_past: bool = False) -> List[Event]:
        query = self.db.query(Event)
        if not include_past:
            query = query.filter(Event.event_datetime > utc_now())
        return query.order_by(Event.event_datetime.asc()).all()

    def search(
        self,
        *,
        name: Optional[str] = None,
        venue: Optional[str] = None,
        category: Optional[str] = None,
        start_dt: Optional[datetime] = None,
        end_dt: Optional[datetime] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        include_past: bool = False,
    ) -> List[Event]:
        query = self.db.query(Event)
        if not include_past:
            query = query.filter(Event.event_datetime > utc_now())
        if name:
            query = query.filter(Event.name.ilike(f"%{name.strip()}%"))
        if venue:
            query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))
        if category:
            query = query.filter(Event.category.ilike(f"%{category.strip()}%"))
        if start_dt is not None:
            query = query.filter(Event.event_datetime >= start_dt)
        if end_dt is not None:
            query = query.filter(Event.event_datetime <= end_dt)
        if min_price is not None:
            query = query.filter(Event.ticket_price >= min_price)
        if max_price is not None:
            query = query.filter(Event.ticket_price <= max_price)
        return query.order_by(Event.event_datetime.asc()).all()
