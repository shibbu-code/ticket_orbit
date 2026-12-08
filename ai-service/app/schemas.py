from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


VALID_CLASSES = {"1A", "2A", "3A", "SL", "CC"}


class ConfirmationPredictRequest(BaseModel):
    train_number: str = Field(..., min_length=2, max_length=12)
    journey_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    source_station: str = Field(..., min_length=1, max_length=8)
    destination_station: str = Field(..., min_length=1, max_length=8)
    booking_class: str = Field(..., min_length=2, max_length=4)
    current_wl_position: int = Field(..., ge=1, le=300)
    historical_cancellation_count: Optional[int] = Field(default=None, ge=0)
    previous_wl_movement: Optional[float] = Field(default=None, ge=0.0, le=50.0)
    booking_count: Optional[int] = Field(default=None, ge=1)
    occupancy_ratio: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    days_before_departure: Optional[int] = Field(default=None, ge=0, le=120)

    @field_validator("booking_class")
    @classmethod
    def check_class(cls, v: str) -> str:
        upper = v.upper().strip()
        if upper not in VALID_CLASSES:
            raise ValueError(f"Unsupported booking_class '{v}'. Must be one of {sorted(VALID_CLASSES)}.")
        return upper

    @field_validator("source_station", "destination_station")
    @classmethod
    def upper_station(cls, v: str) -> str:
        return v.upper().strip()


class WaitlistTrendRequest(BaseModel):
    train_number: str = Field(..., min_length=2, max_length=12)
    journey_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    source_station: str = Field(..., min_length=1, max_length=8)
    destination_station: str = Field(..., min_length=1, max_length=8)
    booking_class: str = Field(..., min_length=2, max_length=4)
    current_wl_position: int = Field(..., ge=1, le=300)
    previous_wl_movement: Optional[float] = Field(default=None, ge=0.0)
    days_before_departure: Optional[int] = Field(default=None, ge=0, le=120)


class DemandPredictRequest(BaseModel):
    train_number: Optional[str] = None
    source_station: str = Field(..., min_length=1, max_length=8)
    destination_station: str = Field(..., min_length=1, max_length=8)
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    days_ahead: int = Field(default=7, ge=1, le=30)
    booking_class: str = Field(default="3A")

    @field_validator("booking_class")
    @classmethod
    def check_class(cls, v: str) -> str:
        upper = v.upper().strip()
        if upper not in VALID_CLASSES:
            raise ValueError(f"Unsupported booking_class '{v}'.")
        return upper


class AvailabilityForecastRequest(BaseModel):
    train_number: str = Field(..., min_length=2, max_length=12)
    source_station: str = Field(..., min_length=1, max_length=8)
    destination_station: str = Field(..., min_length=1, max_length=8)
    booking_class: str = Field(default="3A")
    total_seats_in_class: int = Field(default=32, ge=1, le=500)
    current_occupied_seats: int = Field(default=0, ge=0, le=500)
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    days_ahead: int = Field(default=7, ge=1, le=14)


class HistoricalAnalyticsRequest(BaseModel):
    train_number: Optional[str] = None
    booking_class: Optional[str] = None
    live_bookings_summary: Optional[List[dict]] = None
