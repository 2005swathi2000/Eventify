from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking


class BookingRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, booking_id: int) -> Optional[Booking]:
        return (
            self.db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.id == booking_id)
            .first()
        )

    def list_by_user(self, user_id: int) -> List[Booking]:
        return (
            self.db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc())
            .all()
        )

    def create(
        self,
        *,
        user_id: int,
        event_id: int,
        tickets: int,
        total_price: float,
        commit: bool = True,
    ) -> Booking:
        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            total_price=total_price,
            status="confirmed",
        )
        self.db.add(booking)
        if commit:
            self.db.commit()
            self.db.refresh(booking)
        else:
            self.db.flush()
        return booking
