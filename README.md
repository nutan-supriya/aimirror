AI Mirror

AI-powered beauty mirror for salons and beauty businesses.

Vision

AI Mirror analyzes facial features, skin appearance, hair characteristics,
and provides personalized beauty recommendations.

Core Features

Real-time camera

Face detection

Facial landmarks

Face shape analysis

Skin analysis

Skin tone and undertone estimation

Hair analysis

Hairstyle recommendations

Makeup recommendations

Beauty recommendations

Customer reports

Analysis history

Virtual try-on

Technology

Frontend

React

TypeScript

Backend

Python

FastAPI

Computer Vision

OpenCV

MediaPipe

NumPy

AI

PyTorch

ONNX Runtime

Specialized computer vision models

Database

PostgreSQL

Infrastructure

Docker

AWS

Local development

Start the API:

cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

In another terminal, start the frontend:

cd frontend
npm install
npm run dev

Vite proxies /api requests to http://localhost:8000 during development.
The analysis endpoint validates the uploaded image and returns technical capture
quality only. It does not currently provide medical or dermatological findings.

Project Structure

aimirror/
├── frontend/
├── backend/
├── ai/
├── docs/
├── tests/
├── .gitignore
├── .env.example
└── README.md