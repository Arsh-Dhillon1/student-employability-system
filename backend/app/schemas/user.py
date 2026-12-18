from pydantic import BaseModel, EmailStr, Field


class SignupRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class UserProfileUpdate(BaseModel):
    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
