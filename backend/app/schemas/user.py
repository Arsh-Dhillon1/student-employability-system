from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _strip_non_empty(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be blank")
    return cleaned


class SignupRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)

    @field_validator("full_name", "branch")
    @classmethod
    def validate_non_blank(cls, value: str, info) -> str:
        return _strip_non_empty(value, info.field_name)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    branch: str = Field(min_length=1, max_length=100)
    graduation_year: int = Field(ge=2020, le=2035)

    @field_validator("full_name", "branch")
    @classmethod
    def validate_non_blank(cls, value: str, info) -> str:
        return _strip_non_empty(value, info.field_name)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    branch: str
    graduation_year: int
    role: str

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
