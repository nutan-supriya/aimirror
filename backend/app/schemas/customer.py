from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


AgeRange = Literal["under_18", "18_24", "25_34", "35_44", "45_54", "55_plus"]


class CustomerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    email: str | None = Field(default=None, max_length=254)
    age_range: AgeRange | None = None
    preferred_language: str = Field(default="English", min_length=2, max_length=30)
    skin_goals: list[str] = Field(default_factory=list, max_length=20)
    hair_goals: list[str] = Field(default_factory=list, max_length=20)
    known_sensitivities: list[str] = Field(default_factory=list, max_length=20)
    consent_photo_processing: bool
    consent_photo_storage: bool = False
    retention_days: int | None = Field(default=None, ge=1, le=365)

    @model_validator(mode="after")
    def validate_consent(self):
        if not self.consent_photo_processing:
            raise ValueError("Photo-processing consent is required to create a customer analysis profile.")
        if self.consent_photo_storage and self.retention_days is None:
            raise ValueError("Choose a retention period when photo storage is enabled.")
        if not self.consent_photo_storage:
            self.retention_days = None
        return self


class CustomerResponse(CustomerCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    consented_at: datetime
    created_at: datetime
    updated_at: datetime
