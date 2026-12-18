from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.core.database import get_db
from app.models.student import Student
from app.models.user import User
from app.routers.roadmap import ensure_default_steps
from app.schemas.user import (
    AuthResponse,
    LoginRequest,
    SignupRequest,
    UserProfileUpdate,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/signup", response_model=AuthResponse)
def signup(data: SignupRequest, db: Session = Depends(get_db)):
    email = data.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    user = User(
        full_name=data.full_name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        branch=data.branch.strip(),
        graduation_year=data.graduation_year,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Keep students table in sync so /students/ also reflects signed-up students
    if not db.query(Student).filter(Student.email == email).first():
        db.add(
            Student(
                full_name=user.full_name,
                email=email,
                branch=user.branch,
                graduation_year=user.graduation_year,
            )
        )
        db.commit()

    ensure_default_steps(db, user.id)
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    ensure_default_steps(db, user.id)
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_me(
    data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    new_email = data.email.lower().strip()
    existing = db.query(User).filter(User.email == new_email, User.id != current_user.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already used by another account")

    old_email = current_user.email
    current_user.full_name = data.full_name.strip()
    current_user.email = new_email
    current_user.branch = data.branch.strip()
    current_user.graduation_year = data.graduation_year
    db.commit()
    db.refresh(current_user)

    student = db.query(Student).filter(Student.email == old_email).first()
    if student:
        student.full_name = current_user.full_name
        student.email = current_user.email
        student.branch = current_user.branch
        student.graduation_year = current_user.graduation_year
        db.commit()

    return current_user


@router.post("/logout")
def logout():
    return {"message": "Logged out"}
