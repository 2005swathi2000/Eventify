from sqlalchemy import Column, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.core.database import Base, UTCDateTime, utc_now


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    tickets = Column(Integer, nullable=False)
    total_price = Column(Float, nullable=False)
    booked_at = Column(UTCDateTime(), nullable=False, default=utc_now)
    status = Column(String(20), nullable=False, default="confirmed", index=True)

    user = relationship("User", back_populates="bookings")
    event = relationship("Event", back_populates="bookings")
