from datetime import UTC, datetime
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app

TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(engine, "connect")
def enable_sqlite_fk(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


def test_customer_creation_requires_processing_consent(client):
    # Missing consent_photo_processing must fail
    payload = {
        "name": "Jane Doe",
        "phone": "+91-9876543210",
        "consent_photo_processing": False,
        "consent_photo_storage": False,
    }
    response = client.post("/api/v1/customers", json=payload)
    assert response.status_code == 422
    assert "consent is required" in response.json()["detail"][0]["msg"].lower()


def test_customer_creation_session_save_and_cascade_deletion(client):
    # 1. Create a valid consented customer
    customer_payload = {
        "name": "Ananya Sharma",
        "phone": "+91-9876543210",
        "email": "ananya@example.com",
        "age_range": "25_34",
        "preferred_language": "English",
        "skin_goals": ["hydration", "glow"],
        "hair_goals": ["volume"],
        "known_sensitivities": ["fragrance"],
        "consent_photo_processing": True,
        "consent_photo_storage": False,
        "retention_days": None,
    }
    cust_res = client.post("/api/v1/customers", json=customer_payload)
    assert cust_res.status_code == 201
    customer_id = cust_res.json()["id"]

    # 2. Save a structured analysis session
    session_payload = {
        "customer_id": customer_id,
        "captured_at": datetime.now(UTC).isoformat(),
        "status": "completed",
        "photo_quality": {"brightness": 52, "sharpness": 88, "faceCoverage": 20},
        "skin_tone": {"toneCategory": "tan", "undertone": "warm", "confidence": 78},
        "face_geometry": {"estimatedShape": "oval", "confidence": 72},
        "visible_skin": {"overallConfidence": 82, "concerns": []},
        "recommendations": {"items": ["Hydrating serum"]},
        "algorithm_versions": {
            "skin_tone": "heuristic-v1",
            "face_geometry": "heuristic-v1",
            "visible_skin": "heuristic-v1",
            "recommendations": "rules-v1",
        },
        "raw_photo_retained": False,
    }
    sess_res = client.post("/api/v1/analysis-sessions", json=session_payload)
    assert sess_res.status_code == 201
    session_id = sess_res.json()["id"]
    assert sess_res.json()["raw_photo_retained"] is False

    # 3. Retrieve sessions by customer_id
    list_res = client.get(f"/api/v1/analysis-sessions?customer_id={customer_id}")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1
    assert list_res.json()[0]["id"] == session_id

    # 4. Delete customer and confirm cascade removal
    del_res = client.delete(f"/api/v1/customers/{customer_id}")
    assert del_res.status_code == 204

    # 5. Confirm session is gone
    get_sess = client.get(f"/api/v1/analysis-sessions/{session_id}")
    assert get_sess.status_code == 404