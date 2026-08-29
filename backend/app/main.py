from fastapi import FastAPI

app = FastAPI(
    title="AI Mirror API",
    description="Backend API for the AI Beauty Mirror",
    version="0.1.0",
)


@app.get("/")
def root():
    return {
        "message": "AI Mirror API is running",
        "version": "0.1.0",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }