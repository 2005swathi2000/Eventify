from datetime import datetime, timezone
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.validators import require_strict_int


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _validate_non_blank(value: str, field_name: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} cannot be blank")
    return stripped


class EventCreate(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=5000)
    event_datetime: datetime
    ticket_price: float = Field(..., ge=0)
    available_seats: int = Field(..., ge=0)

    @field_validator("available_seats", mode="before")
    @classmethod
    def strict_seats(cls, v: Any) -> int:
        return require_strict_int(v, "available_seats")

    @field_validator("event_code")
    @classmethod
    def clean_code(cls, v: str) -> str:
        return _validate_non_blank(v, "Event code").upper()

    @field_validator("name", "venue", "category", "description")
    @classmethod
    def clean_text(cls, v: str, info) -> str:
        return _validate_non_blank(v, info.field_name.capitalize())

    @field_validator("event_datetime")
    @classmethod
    def normalize_dt(cls, v: datetime) -> datetime:
        return _ensure_utc(v)


class EventUpdate(BaseModel):
    event_code: Optional[str] = Field(default=None, min_length=1, max_length=50)
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    venue: Optional[str] = Field(default=None, min_length=1, max_length=200)
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, min_length=1, max_length=5000)
    event_datetime: Optional[datetime] = None
    ticket_price: Optional[float] = Field(default=None, ge=0)
    available_seats: Optional[int] = Field(default=None, ge=0)

    @field_validator("available_seats", mode="before")
    @classmethod
    def strict_seats(cls, v: Any) -> Optional[int]:
        if v is None:
            return None
        return require_strict_int(v, "available_seats")

    @field_validator("event_code")
    @classmethod
    def clean_code(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return _validate_non_blank(v, "Event code").upper()

    @field_validator("name", "venue", "category", "description")
    @classmethod
    def clean_text(cls, v: Optional[str], info) -> Optional[str]:
        if v is None:
            return None
        return _validate_non_blank(v, info.field_name.capitalize())

    @field_validator("event_datetime")
    @classmethod
    def normalize_dt(cls, v: Optional[datetime]) -> Optional[datetime]:
        if v is None:
            return None
        return _ensure_utc(v)


class EventResponse(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    category: str
    description: str
    event_datetime: datetime
    ticket_price: float
    available_seats: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
