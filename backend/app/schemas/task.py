from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List
from ..models.task import TaskStatus, TaskPriority, TaskHistoryAction
from .user import User

# Base task schema
class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    project_id: str
    assigned_to: Optional[str] = None
    due_date: Optional[datetime] = None

# Schema for creating a task
class TaskCreate(TaskBase):
    pass

# Schema for updating a task
class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    assigned_to: Optional[str] = None
    due_date: Optional[datetime] = None

# Schema for task response
class Task(TaskBase):
    id: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# Schema for task with details
class TaskDetail(Task):
    creator: User
    assignee: Optional[User] = None
    project_name: Optional[str] = None
    comment_count: int = 0
    
    class Config:
        from_attributes = True

# Schema for task comment
class TaskCommentBase(BaseModel):
    content: str = Field(..., min_length=1)

class TaskCommentCreate(TaskCommentBase):
    task_id: str

class TaskComment(TaskCommentBase):
    id: str
    task_id: str
    user_id: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class TaskCommentDetail(TaskComment):
    user: User
    
    class Config:
        from_attributes = True

# Schema for task history
class TaskHistoryBase(BaseModel):
    action: TaskHistoryAction
    field_changed: Optional[str] = None
    old_value: Optional[str] = None
    new_value: Optional[str] = None

class TaskHistoryCreate(TaskHistoryBase):
    task_id: str
    user_id: str

class TaskHistory(TaskHistoryBase):
    id: str
    task_id: str
    user_id: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class TaskHistoryDetail(TaskHistory):
    user: User
    
    class Config:
        from_attributes = True

# Schema for Kanban board
class KanbanBoard(BaseModel):
    todo: List[TaskDetail] = []
    in_progress: List[TaskDetail] = []
    review: List[TaskDetail] = []
    done: List[TaskDetail] = []

# Schema for task status update
class TaskStatusUpdate(BaseModel):
    status: TaskStatus