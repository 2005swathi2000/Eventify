from datetime import datetime, timezone
from typing import Annotated, Optional

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator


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
    available_seats: Annotated[int, StrictInt(), Field(ge=0)]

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
    available_seats: Optional[Annotated[int, StrictInt(), Field(ge=0)]] = None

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
