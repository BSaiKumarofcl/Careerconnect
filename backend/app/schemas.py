from pydantic import BaseModel, Field,ConfigDict,EmailStr
from typing import Optional
class UserRegister(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    role: str = Field(..., pattern="^(candidate|recruiter)$")

class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: EmailStr
    role: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class JobCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1)
    company: str = Field(..., min_length=1, max_length=100)
    location: str = Field(..., min_length=1, max_length=100)
    salary: int = Field(..., gt=0)

class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    company: str
    location: str
    salary: Optional[int]
    recruiter_id: int

class ApplicationJob(BaseModel):
    id: int
    title: str
    company: str
    location: str

class ApplicationCandidate(BaseModel):
    id: int
    name: str
    email: str

class ApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    job_id: int
    user_id: int
    status: str
    job: Optional[ApplicationJob] = None
    candidate: Optional[ApplicationCandidate] = None
