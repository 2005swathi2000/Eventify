from datetime import date, datetime, time, timezone
from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models.event import Event
from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreate, EventUpdate


def _parse_date_boundary(raw: Optional[str], *, end_of_day: bool = False) -> Optional[datetime]:
    if not raw:
        return None
    cleaned = raw.strip()
    if len(cleaned) == 10:
        try:
            parsed_date = date.fromisoformat(cleaned)
        except ValueError as exc:
            raise BadRequestError(f"Invalid date format: {raw}. Use YYYY-MM-DD or ISO-8601.") from exc
        boundary_time = time.max if end_of_day else time.min
        return datetime.combine(parsed_date, boundary_time, tzinfo=timezone.utc)
    try:
        parsed_dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
    except ValueError as exc:
        raise BadRequestError(f"Invalid datetime format: {raw}") from exc
    if parsed_dt.tzinfo is None:
        return parsed_dt.replace(tzinfo=timezone.utc)
    return parsed_dt.astimezone(timezone.utc)


class EventService:
    def __init__(self, db: Session):
        self.event_repo = EventRepository(db)

    def create_event(self, payload: EventCreate) -> Event:
        if self.event_repo.get_by_code(payload.event_code) is not None:
            raise ConflictError(f"Event code '{payload.event_code}' already exists")
        return self.event_repo.create(**payload.model_dump())

    def get_event(self, event_id: int) -> Event:
        event = self.event_repo.get_by_id(event_id)
        if event is None:
            raise NotFoundError(f"Event with id {event_id} not found")
        return event

    def list_events(self, *, include_past: bool = False) -> List[Event]:
        return self.event_repo.list_events(include_past=include_past)

    def search_events(
        self,
        *,
        name: Optional[str] = None,
        venue: Optional[str] = None,
        category: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        include_past: bool = False,
    ) -> List[Event]:
        start_dt = _parse_date_boundary(start_date, end_of_day=False)
        end_dt = _parse_date_boundary(end_date, end_of_day=True)
        if start_dt and end_dt and start_dt > end_dt:
            raise BadRequestError("start_date cannot be after end_date")
        if min_price is not None and max_price is not None and min_price > max_price:
            raise BadRequestError("min_price cannot be greater than max_price")

        return self.event_repo.search(
            name=name,
            venue=venue,
            category=category,
            start_dt=start_dt,
            end_dt=end_dt,
            min_price=min_price,
            max_price=max_price,
            include_past=include_past,
        )

    def update_event(self, event_id: int, payload: EventUpdate) -> Event:
        event = self.get_event(event_id)
        updates = payload.model_dump(exclude_unset=True)
        if "event_code" in updates and updates["event_code"] != event.event_code:
            existing = self.event_repo.get_by_code(updates["event_code"])
            if existing is not None and existing.id != event.id:
                raise ConflictError(f"Event code '{updates['event_code']}' already exists")
        return self.event_repo.update(event, updates)

    def delete_event(self, event_id: int) -> None:
        event = self.get_event(event_id)
        self.event_repo.delete(event)
