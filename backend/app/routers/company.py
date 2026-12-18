import re

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.company import Company
from app.models.practice import Bookmark
from app.models.user import User
from app.schemas.company import CompanyCreate, CompanyResponse
from app.schemas.practice import BookmarkToggleResponse

router = APIRouter(prefix="/companies", tags=["Companies"])


@router.get("/", response_model=list[CompanyResponse])
def list_companies(db: Session = Depends(get_db)):
    return db.query(Company).order_by(Company.id.asc()).all()


@router.post("/", response_model=CompanyResponse)
def create_company(
    data: CompanyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Company name is required")

    slug = data.slug.strip() or re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not slug:
        raise HTTPException(status_code=400, detail="Company slug could not be generated")

    if db.query(Company).filter(Company.slug == slug).first():
        raise HTTPException(status_code=400, detail="Company already exists")

    payload = data.model_dump()
    payload["name"] = name
    payload["slug"] = slug
    payload["role"] = data.role.strip()

    company = Company(
        **payload,
        logo=name[0].upper(),
        is_community=True,
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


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
