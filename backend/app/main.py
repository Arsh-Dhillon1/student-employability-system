from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import engine, Base, ensure_user_role_column
from app.models import User, RevokedToken, Student, Company, Question, PracticeAttempt, Bookmark, RoadmapStep
from app.routers.auth import router as auth_router
from app.routers.student import router as student_router
from app.routers.company import router as company_router
from app.routers.practice import router as practice_router
from app.routers.roadmap import router as roadmap_router


app = FastAPI(
    title="Student Employability System",
    description="AI-powered student employability and placement optimization platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "null",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(student_router)
app.include_router(company_router)
app.include_router(practice_router)
app.include_router(roadmap_router)

Base.metadata.create_all(bind=engine)
ensure_user_role_column()


@app.get("/")
def home():
    return {
        "message": "Student Employability System API is running!",
        "status": "success"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }
