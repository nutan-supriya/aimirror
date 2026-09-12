from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

load_dotenv()

from app.database import Base, engine
from app.routers import analyses, analysis_sessions, customers
from app.routers import recommendations
from routers import storage

# 1. Create database tables
Base.metadata.create_all(bind=engine)

# 2. Define the 'app' FIRST
app = FastAPI(
    title="AI Mirror Salon Platform API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# 3. Add Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 4. Attach Routers NOW that 'app' exists
app.include_router(customers.router)
app.include_router(analysis_sessions.router)
app.include_router(analyses.router)
app.include_router(recommendations.router)
app.include_router(storage.router)

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}