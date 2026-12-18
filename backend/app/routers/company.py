import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_admin
from app.core.database import get_db
from app.models.company import Company
from app.models.practice import Bookmark
from app.models.user import User
from app.schemas.company import CompanyCreate, CompanyResponse
from app.schemas.practice import BookmarkToggleResponse

router = APIRouter(prefix="/companies", tags=["Companies"])


@router.get("/", response_model=list[CompanyResponse])
def list_companies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Company).order_by(Company.id.asc()).all()


@router.post("/", response_model=CompanyResponse, status_code=status.HTTP_201_CREATED)
def create_company(
    data: CompanyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name = data.name.strip()
    role = data.role.strip()
    if not name or not role:
        raise HTTPException(status_code=400, detail="Company name and role are required")

    slug = data.slug.strip() or re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not slug:
        raise HTTPException(status_code=400, detail="Company slug could not be generated")

    if db.query(Company).filter(Company.slug == slug).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Company already exists")

    company = Company(
        name=name,
        slug=slug,
        role=role,
        industry=data.industry.strip(),
        rounds=data.rounds,
        process=data.process.strip() if data.process else None,
        status=data.status.strip(),
        logo=name[0].upper(),
        is_community=True,
    )
    try:
        db.add(company)
        db.commit()
        db.refresh(company)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Company already exists")
    return company


@router.delete("/{slug}")
def delete_company(
    slug: str,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.slug == slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    db.query(Bookmark).filter(Bookmark.company_slug == slug).delete()
    db.delete(company)
    db.commit()
    return {"message": f"Deleted {slug}"}


@router.get("/bookmarks", response_model=list[str])
def list_bookmarks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id)
        .order_by(Bookmark.id.asc())
        .all()
    )
    return [row.company_slug for row in rows]


@router.post("/{slug}/bookmark", response_model=BookmarkToggleResponse)
def toggle_bookmark(
    slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.slug == slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    existing = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.company_slug == slug)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return BookmarkToggleResponse(company_slug=slug, bookmarked=False)

    db.add(Bookmark(user_id=current_user.id, company_slug=slug))
    db.commit()
    return BookmarkToggleResponse(company_slug=slug, bookmarked=True)
