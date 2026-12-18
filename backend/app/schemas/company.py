from pydantic import BaseModel, ConfigDict, Field


class CompanyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(default="", max_length=100)
    role: str = Field(min_length=1, max_length=100)
    industry: str = Field(default="Community", min_length=1, max_length=50)
    rounds: int = Field(default=1, ge=1, le=20)
    process: str | None = Field(default=None, max_length=5000)
    status: str = Field(default="Community added", min_length=1, max_length=100)


class CompanyResponse(BaseModel):
    id: int
    name: str
    slug: str
    logo: str
    class_name: str
    industry: str
    role: str
    rounds: int
    process: str | None
    status: str
    is_community: bool

    model_config = ConfigDict(from_attributes=True)
