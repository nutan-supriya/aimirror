from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.customer import Customer
from app.schemas.customer import CustomerCreate, CustomerResponse


router = APIRouter(prefix="/customers", tags=["customers"])
Database = Annotated[Session, Depends(get_db)]

router = APIRouter(prefix="/api/v1/customers", tags=["Customers"])

# This MUST be "" (empty string), not "/"
# @router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
# def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
#     # ...

@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, database: Database) -> Customer:
    customer = Customer(
        **payload.model_dump(),
        consented_at=datetime.now(UTC),
    )
    database.add(customer)
    database.commit()
    database.refresh(customer)
    return customer


@router.get("", response_model=list[CustomerResponse])
def list_customers(
    database: Database,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Customer]:
    statement = select(Customer).order_by(Customer.created_at.desc()).offset(offset).limit(limit)
    return list(database.scalars(statement))


@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(customer_id: str, database: Database) -> Customer:
    customer = database.get(Customer, customer_id)

    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found.")

    return customer


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(customer_id: str, database: Database) -> Response:
    customer = database.get(Customer, customer_id)

    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found.")

    database.delete(customer)
    database.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
