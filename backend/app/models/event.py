from sqlalchemy import Column, Float, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base, UTCDateTime, utc_now


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    event_code = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False, index=True)
    venue = Column(String(200), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)
    description = Column(Text, nullable=False)
    event_datetime = Column(UTCDateTime(), nullable=False, index=True)
    ticket_price = Column(Float, nullable=False)
    available_seats = Column(Integer, nullable=False)
    created_at = Column(UTCDateTime(), nullable=False, default=utc_now)
    updated_at = Column(UTCDateTime(), nullable=False, default=utc_now, onupdate=utc_now)

    bookings = relationship("Booking", back_populates="event", cascade="all, delete-orphan")
