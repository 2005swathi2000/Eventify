from typing import List

from sqlalchemy import text, update
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.booking import Booking
from app.models.event import Event
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository


class BookingService:
    def __init__(self, db: Session):
        self.db = db
        self.booking_repo = BookingRepository(db)
        self.event_repo = EventRepository(db)

    def _begin_write_transaction(self) -> None:
        """Start an immediate write transaction on SQLite to serialize concurrent writers safely."""
        if self.db.in_transaction():
            self.db.rollback()
        dialect_name = self.db.bind.dialect.name if self.db.bind is not None else ""
        if dialect_name == "sqlite":
            self.db.execute(text("BEGIN IMMEDIATE"))

    def book_tickets(self, *, user_id: int, event_id: int, tickets: int) -> Booking:
        if tickets < 1:
            raise BadRequestError("Ticket count must be at least 1")

        try:
            self._begin_write_transaction()
            event = self.event_repo.get_by_id(event_id)
            if event is None:
                raise NotFoundError(f"Event with id {event_id} not found")

            now = utc_now()
            if event.event_datetime <= now:
                raise BadRequestError("Past events cannot be booked")

            if event.available_seats == 0:
                raise BadRequestError("Event is sold out")

            if event.available_seats < tickets:
                raise BadRequestError(
                    f"Not enough seats available. Requested {tickets}, remaining {event.available_seats}"
                )

            # Atomic conditional decrement prevents overselling even across concurrent transactions
            stmt = (
                update(Event)
                .where(Event.id == event_id, Event.available_seats >= tickets)
                .values(available_seats=Event.available_seats - tickets, updated_at=now)
            )
            result = self.db.execute(stmt)
            if result.rowcount != 1:
                raise BadRequestError("Not enough seats available")

            total_price = round(float(event.ticket_price) * tickets, 2)
            booking = self.booking_repo.create(
                user_id=user_id,
                event_id=event_id,
                tickets=tickets,
                total_price=total_price,
                commit=False,
            )
            self.db.commit()
            return self.booking_repo.get_by_id(booking.id)
        except Exception:
            self.db.rollback()
            raise

    def add_seats(self, *, event_id: int, seats: int) -> Event:
        if seats < 1:
            raise BadRequestError("Seats to add must be at least 1")

        try:
            self._begin_write_transaction()
            event = self.event_repo.get_by_id(event_id)
            if event is None:
                raise NotFoundError(f"Event with id {event_id} not found")

            stmt = (
                update(Event)
                .where(Event.id == event_id)
                .values(available_seats=Event.available_seats + seats, updated_at=utc_now())
            )
            self.db.execute(stmt)
            self.db.commit()
            self.db.expire_all()
            return self.event_repo.get_by_id(event_id)
        except Exception:
            self.db.rollback()
            raise

    def get_my_bookings(self, *, user_id: int) -> List[Booking]:
        return self.booking_repo.list_by_user(user_id)

    def cancel_booking(self, *, user_id: int, booking_id: int) -> Booking:
        try:
            self._begin_write_transaction()
            booking = self.booking_repo.get_by_id(booking_id)
            if booking is None:
                raise NotFoundError(f"Booking with id {booking_id} not found")

            if booking.user_id != user_id:
                raise ForbiddenError("Only the booking owner can cancel this booking")

            if booking.status == "cancelled":
                raise BadRequestError("Booking is already cancelled")

            now = utc_now()
            if booking.event is None or booking.event.event_datetime <= now:
                raise BadRequestError("Cannot cancel a booking after the event has started")

            # Atomic status transition ensures seats are restored at most once
            cancel_stmt = (
                update(Booking)
                .where(Booking.id == booking_id, Booking.status == "confirmed")
                .values(status="cancelled")
            )
            cancel_result = self.db.execute(cancel_stmt)
            if cancel_result.rowcount != 1:
                raise BadRequestError("Booking is already cancelled")

            restore_stmt = (
                update(Event)
                .where(Event.id == booking.event_id)
                .values(
                    available_seats=Event.available_seats + booking.tickets,
                    updated_at=now,
                )
            )
            self.db.execute(restore_stmt)
            self.db.commit()
            self.db.expire_all()
            return self.booking_repo.get_by_id(booking_id)
        except Exception:
            self.db.rollback()
            raise
