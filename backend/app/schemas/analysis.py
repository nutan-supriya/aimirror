from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ImageMetrics(BaseModel):
    width: int = Field(ge=1)
    height: int = Field(ge=1)
    brightness: int = Field(ge=0, le=100)
    sharpness: int = Field(ge=0, le=100)
    acceptable: bool


class AnalysisResponse(BaseModel):
    analysis_id: str
    status: Literal["quality_passed", "retake_recommended"]
    created_at: datetime
    image: ImageMetrics
    observations: list[str]
    disclaimer: str
