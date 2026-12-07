from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.student import Student
from app.schemas.student import StudentCreate, StudentResponse

router = APIRouter(
    prefix="/students",
    tags=["Students"]
)


@router.post("/", response_model=StudentResponse)
def create_student(
    student: StudentCreate,
    db: Session = Depends(get_db)
):
    new_student = Student(
        full_name=student.full_name,
        email=student.email,
        branch=student.branch,
        graduation_year=student.graduation_year
    )

    db.add(new_student)
    db.commit()
    db.refresh(new_student)

    return new_student