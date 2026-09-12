from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class AnalysisSessionCreate(BaseModel):
    customer_id: str = Field(..., description="UUID of the customer profile")
    captured_at: datetime
    status: str = Field(default="completed")
    photo_quality: Dict[str, Any]
    skin_tone: Dict[str, Any]
    face_geometry: Dict[str, Any]
    visible_skin: Dict[str, Any]
    recommendations: Dict[str, Any]
    algorithm_versions: Dict[str, str]
    raw_photo_retained: bool = False


class AnalysisSessionResponse(BaseModel):
    id: str
    customer_id: str
    captured_at: datetime
    status: str
    photo_quality: Dict[str, Any]
    skin_tone: Dict[str, Any]
    face_geometry: Dict[str, Any]
    visible_skin: Dict[str, Any]
    recommendations: Dict[str, Any]
    algorithm_versions: Dict[str, str]
    raw_photo_retained: bool
    created_at: datetime

    class Config:
        from_attributes = True