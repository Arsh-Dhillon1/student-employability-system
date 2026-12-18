from sqlalchemy import String, Integer, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    logo: Mapped[str] = mapped_column(String(5), nullable=False)
    class_name: Mapped[str] = mapped_column(String(30), default="accenture")
    industry: Mapped[str] = mapped_column(String(50), nullable=False)
    role: Mapped[str] = mapped_column(String(100), nullable=False)
    rounds: Mapped[int] = mapped_column(Integer, default=3)
    process: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(100), default="Sample guide")
    is_community: Mapped[bool] = mapped_column(Boolean, default=False)