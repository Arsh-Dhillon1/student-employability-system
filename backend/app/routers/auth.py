from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import (
    bearer_scheme,
    create_access_token,
    decode_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.core.database import get_db
from app.models.student import Student
from app.models.user import RevokedToken, User
from app.routers.roadmap import ensure_default_steps
from app.schemas.user import (
    AuthResponse,
    LoginRequest,
    SignupRequest,
    UserProfileUpdate,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(data: SignupRequest, db: Session = Depends(get_db)):
    email = data.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        full_name=data.full_name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        branch=data.branch.strip(),
        graduation_year=data.graduation_year,
        role="student",
    )

    try:
        db.add(user)
        db.flush()

        # Keep students table in sync within the same atomic transaction
        if not db.query(Student).filter(Student.email == email).first():
            db.add(
                Student(
                    full_name=user.full_name,
                    email=email,
                    branch=user.branch,
                    graduation_year=user.graduation_year,
                )
            )

        ensure_default_steps(db, user.id, commit=False)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    ensure_default_steps(db, user.id)
    token = create_access_token(user.id, user.email, user.role)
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
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already used by another account",
        )

    old_email = current_user.email
    current_user.full_name = data.full_name.strip()
    current_user.email = new_email
    current_user.branch = data.branch.strip()
    current_user.graduation_year = data.graduation_year

    student = db.query(Student).filter(Student.email == old_email).first()
    if student:
        student.full_name = current_user.full_name
        student.email = current_user.email
        student.branch = current_user.branch
        student.graduation_year = current_user.graduation_year

    try:
        db.commit()
        db.refresh(current_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already used by another account",
        )

    return current_user


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if credentials and credentials.credentials:
        payload = decode_access_token(credentials.credentials)
        jti = payload["jti"]
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
            db.add(RevokedToken(jti=jti, expires_at=exp))
            db.commit()
    return {"message": "Logged out"}
