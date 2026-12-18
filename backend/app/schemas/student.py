from pydantic import BaseModel, EmailStr

class StudentCreate(BaseModel):
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int


class StudentUpdate(BaseModel):
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int


class StudentResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int

    model_config = {
        "from_attributes": True
    }