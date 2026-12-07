from fastapi import FastAPI

from app.core.database import engine, Base
from app.models import Student
from app.routers.student import router as student_router

app = FastAPI(
    title="Student Employability System",
    description="AI-powered student employability and placement optimization platform",
    version="1.0.0"
)

app.include_router(student_router)

Base.metadata.create_all(bind=engine)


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
