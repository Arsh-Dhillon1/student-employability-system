from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.student import Student
from app.schemas.student import StudentCreate, StudentResponse, StudentUpdate

router = APIRouter(
    prefix="/students",
    tags=["Students"]
)


@router.post("/", response_model=StudentResponse)
def create_student(
    student: StudentCreate,
    db: Session = Depends(get_db)
):
    existing = db.query(Student).filter(Student.email == student.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A student with this email already exists")

    new_student = Student(
        full_name=student.full_name.strip(),
        email=student.email,
        branch=student.branch.strip(),
        graduation_year=student.graduation_year
    )

    db.add(new_student)
    db.commit()
    db.refresh(new_student)

    return new_student


@router.get("/", response_model=list[StudentResponse])
def get_students(db: Session = Depends(get_db)):
    return db.query(Student).order_by(Student.id.asc()).all()


@router.put("/{student_id}", response_model=StudentResponse)
def update_student(
    student_id: int,
    data: StudentUpdate,
    db: Session = Depends(get_db)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    email_owner = db.query(Student).filter(
        Student.email == data.email,
        Student.id != student_id
    ).first()
    if email_owner:
        raise HTTPException(status_code=400, detail="Email is already used by another student")

    student.full_name = data.full_name.strip()
    student.email = data.email
    student.branch = data.branch.strip()
    student.graduation_year = data.graduation_year

    db.commit()
    db.refresh(student)
    return student