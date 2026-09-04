from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.analyses import router as analyses_router

app = FastAPI(
    title="AI Mirror API",
    description="Backend API for the AI Beauty Mirror",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

app.include_router(analyses_router, prefix="/api/v1")


@app.get("/")
def root():
    return {
        "message": "AI Mirror API is running",
        "version": "0.2.0",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }
