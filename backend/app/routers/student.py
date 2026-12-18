from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_admin
from app.core.database import get_db
from app.models.student import Student
from app.models.user import User
from app.schemas.student import StudentCreate, StudentResponse, StudentUpdate

router = APIRouter(
    prefix="/students",
    tags=["Students"]
)


@router.post("/", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
def create_student(
    student: StudentCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = student.email.lower().strip()
    if db.query(Student).filter(Student.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student with this email already exists",
        )

    new_student = Student(
        full_name=student.full_name.strip(),
        email=email,
        branch=student.branch.strip(),
        graduation_year=student.graduation_year,
    )

    try:
        db.add(new_student)
        db.commit()
        db.refresh(new_student)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student with this email already exists",
        )

    return new_student


@router.get("/", response_model=list[StudentResponse])
def get_students(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return db.query(Student).order_by(Student.id.asc()).all()


@router.get("/{student_id}", response_model=StudentResponse)
def get_student(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if current_user.role != "admin" and student.email.lower() != current_user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another student's record",
        )
    return student


@router.put("/{student_id}", response_model=StudentResponse)
def update_student(
    student_id: int,
    data: StudentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if current_user.role != "admin" and student.email.lower() != current_user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to modify another student's record",
        )

    new_email = data.email.lower().strip()
    email_owner = db.query(Student).filter(
        Student.email == new_email,
        Student.id != student_id,
    ).first()
    if email_owner:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already used by another student",
        )

    student.full_name = data.full_name.strip()
    student.email = new_email
    student.branch = data.branch.strip()
    student.graduation_year = data.graduation_year

    try:
        db.commit()
        db.refresh(student)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already used by another student",
        )

    return student
