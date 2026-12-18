from pydantic import BaseModel, ConfigDict, EmailStr, Field


class StudentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)


class StudentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)


class StudentResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int

    model_config = ConfigDict(from_attributes=True)
