from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.analysis_session import AnalysisSession
from app.models.customer import Customer
from app.schemas.analysis_session import AnalysisSessionCreate, AnalysisSessionResponse

router = APIRouter(prefix="/api/v1/analysis-sessions", tags=["Analysis Sessions"])


@router.post("", response_model=AnalysisSessionResponse, status_code=status.HTTP_201_CREATED)
def create_session(payload: AnalysisSessionCreate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Referenced customer does not exist.",
        )
    if not customer.consent_photo_processing:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer has not provided required photo processing consent.",
        )

    session_data = payload.model_dump()
    session = AnalysisSession(**session_data)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("", response_model=List[AnalysisSessionResponse])
def list_sessions(customer_id: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(AnalysisSession)
    if customer_id:
        query = query.filter(AnalysisSession.customer_id == customer_id)
    return query.order_by(AnalysisSession.created_at.desc()).all()


@router.get("/{session_id}", response_model=AnalysisSessionResponse)
def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(AnalysisSession).filter(AnalysisSession.id == session_id).first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found.",
        )
    return session