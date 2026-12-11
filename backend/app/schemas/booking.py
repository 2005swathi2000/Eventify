from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


from app.schemas.validators import require_strict_int


class BookingCreate(BaseModel):
    tickets: int = Field(..., ge=1)

    @field_validator("tickets", mode="before")
    @classmethod
    def validate_strict_tickets(cls, v: Any) -> int:
        return require_strict_int(v, "tickets")


class AddSeatsRequest(BaseModel):
    seats: int = Field(..., ge=1)

    @field_validator("seats", mode="before")
    @classmethod
    def validate_strict_seats(cls, v: Any) -> int:
        return require_strict_int(v, "seats")


class BookingEventInfo(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: float

    model_config = ConfigDict(from_attributes=True)


class BookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: Optional[BookingEventInfo] = None

    model_config = ConfigDict(from_attributes=True)
