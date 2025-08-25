from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List
from ..models.project import ProjectStatus
from .user import User

# Base project schema
class ProjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: ProjectStatus = ProjectStatus.ACTIVE
    start_date: datetime
    end_date: Optional[datetime] = None

# Schema for creating a project
class ProjectCreate(ProjectBase):
    member_ids: Optional[List[str]] = []

# Schema for updating a project
class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    member_ids: Optional[List[str]] = None

# Schema for project response
class Project(ProjectBase):
    id: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# Schema for project with members and tasks
class ProjectDetail(Project):
    creator: User
    members: List[User] = []
    task_count: int = 0
    completed_task_count: int = 0
    
    class Config:
        from_attributes = True

# Schema for project member
class ProjectMemberBase(BaseModel):
    project_id: str
    user_id: str

class ProjectMember(ProjectMemberBase):
    id: str
    joined_at: datetime
    
    class Config:
        from_attributes = True

class ProjectMemberDetail(ProjectMember):
    user: User
    
    class Config:
        from_attributes = True