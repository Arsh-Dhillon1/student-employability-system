from pydantic import BaseModel


class CompanyCreate(BaseModel):
    name: str
    slug: str
    role: str
    industry: str = "Community"
    rounds: int = 1
    process: str | None = None
    status: str = "Community added"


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

    model_config = {"from_attributes": True}