from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ..core.database import get_db
from ..core.deps import get_current_active_user
from ..models.user import User
from ..models.project import Project, ProjectMember
from ..models.task import Task, TaskComment, TaskHistory, TaskHistoryAction
from ..schemas.task import (
    Task as TaskSchema,
    TaskCreate,
    TaskUpdate,
    TaskDetail,
    TaskComment as TaskCommentSchema,
    TaskCommentCreate,
    TaskCommentDetail,
    TaskHistoryDetail,
    KanbanBoard,
    TaskStatusUpdate
)

router = APIRouter()

# ------------------ HELPER FUNCTIONS ------------------
def has_project_access(user: User, project_id: str, db: Session) -> bool:
    """Check if a user has access to a project."""
    if user.role in ["admin", "manager"]:
        return True

    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return False

    if project.created_by == user.id:
        return True

    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user.id
    ).first()
    return member is not None

def create_task_history(
    db: Session, task_id: str, user_id: str,
    action: TaskHistoryAction,
    field_changed: Optional[str] = None,
    old_value: Optional[str] = None,
    new_value: Optional[str] = None
):
    """Create a task history entry."""
    history = TaskHistory(
        task_id=task_id,
        user_id=user_id,
        action=action,
        field_changed=field_changed,
        old_value=old_value,
        new_value=new_value
    )
    db.add(history)

# ------------------ TASKS CRUD ------------------
@router.get("/", response_model=List[TaskDetail])
def read_tasks(
    project_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    assigned_to: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get tasks list with optional filters."""
    query = db.query(Task)

    # Filter by project
    if project_id:
        if not has_project_access(current_user, project_id, db):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                                detail="Not enough permissions to access this project")
        query = query.filter(Task.project_id == project_id)
    elif current_user.role not in ["admin", "manager"]:
        # Filter tasks to only accessible projects
        accessible_projects = db.query(Project.id).join(ProjectMember).filter(
            (ProjectMember.user_id == current_user.id) | (Project.created_by == current_user.id)
        ).subquery()
        query = query.filter(Task.project_id.in_(accessible_projects))

    if status:
        query = query.filter(Task.status == status)
    if assigned_to:
        query = query.filter(Task.assigned_to == assigned_to)

    tasks = query.offset(skip).limit(limit).all()

    # Enrich with additional info
    result = []
    for task in tasks:
        comment_count = db.query(TaskComment).filter(TaskComment.task_id == task.id).count()
        result.append(TaskDetail(
            **task.__dict__,
            creator=task.creator,
            assignee=task.assignee,
            project_name=task.project.name if task.project else None,
            comment_count=comment_count
        ))
    return result

@router.get("/kanban/{project_id}", response_model=KanbanBoard)
def get_kanban_board(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get tasks grouped for Kanban board."""
    if not has_project_access(current_user, project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to access this project")

    tasks = db.query(Task).filter(Task.project_id == project_id).all()
    board = KanbanBoard()

    for task in tasks:
        comment_count = db.query(TaskComment).filter(TaskComment.task_id == task.id).count()
        task_detail = TaskDetail(
            **task.__dict__,
            creator=task.creator,
            assignee=task.assignee,
            project_name=task.project.name if task.project else None,
            comment_count=comment_count
        )
        getattr(board, task.status.value, board.todo).append(task_detail)

    return board

@router.post("/", response_model=TaskSchema)
def create_task(
    task_data: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new task."""
    if not has_project_access(current_user, task_data.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to create tasks in this project")

    # Verify assigned user access
    if task_data.assigned_to:
        assigned_user = db.query(User).filter(User.id == task_data.assigned_to).first()
        if not assigned_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                                detail="Assigned user not found")
        if not has_project_access(assigned_user, task_data.project_id, db):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                                detail="Assigned user does not have access to this project")

    db_task = Task(
        title=task_data.title,
        description=task_data.description,
        status=task_data.status,
        priority=task_data.priority,
        project_id=task_data.project_id,
        assigned_to=task_data.assigned_to,
        created_by=current_user.id,
        due_date=task_data.due_date
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)

    create_task_history(db, db_task.id, current_user.id, TaskHistoryAction.CREATED)
    if task_data.assigned_to:
        create_task_history(db, db_task.id, current_user.id, TaskHistoryAction.ASSIGNED,
                            "assigned_to", None, task_data.assigned_to)
    db.commit()
    return db_task

# ------------------ SINGLE TASK ------------------
@router.get("/{task_id}", response_model=TaskDetail)
def read_task(task_id: str, current_user: User = Depends(get_current_active_user),
              db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to access this task")
    comment_count = db.query(TaskComment).filter(TaskComment.task_id == task.id).count()
    return TaskDetail(
        **task.__dict__,
        creator=task.creator,
        assignee=task.assignee,
        project_name=task.project.name if task.project else None,
        comment_count=comment_count
    )

# ------------------ UPDATE TASK ------------------
@router.put("/{task_id}", response_model=TaskSchema)
def update_task(task_id: str, task_update: TaskUpdate,
                current_user: User = Depends(get_current_active_user),
                db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to update this task")

    old_values = task.__dict__.copy()
    update_data = task_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        old_value = old_values.get(field)
        if old_value != value:
            setattr(task, field, value)
            create_task_history(db, task_id, current_user.id, TaskHistoryAction.UPDATED,
                                field, str(old_value), str(value))
    db.commit()
    db.refresh(task)
    return task

# ------------------ DELETE TASK ------------------
@router.delete("/{task_id}")
def delete_task(task_id: str, current_user: User = Depends(get_current_active_user),
                db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to delete this task")
    project = db.query(Project).filter(Project.id == task.project_id).first()
    if (current_user.role not in ["admin", "manager"] and
        task.created_by != current_user.id and
        project.created_by != current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to delete this task")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully"}

# ------------------ TASK COMMENTS ------------------
@router.get("/{task_id}/comments", response_model=List[TaskCommentDetail])
def read_task_comments(task_id: str, current_user: User = Depends(get_current_active_user),
                       db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to access this task")
    comments = db.query(TaskComment).filter(TaskComment.task_id == task_id).order_by(
        TaskComment.created_at.desc()).all()
    return [TaskCommentDetail(**comment.__dict__, user=comment.user) for comment in comments]

@router.post("/{task_id}/comments", response_model=TaskCommentSchema)
def create_task_comment(task_id: str, comment_data: TaskCommentCreate,
                        current_user: User = Depends(get_current_active_user),
                        db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to comment on this task")
    db_comment = TaskComment(task_id=task_id, user_id=current_user.id, content=comment_data.content)
    db.add(db_comment)
    db.commit()
    db.refresh(db_comment)
    create_task_history(db, task_id, current_user.id, TaskHistoryAction.COMMENTED)
    db.commit()
    return db_comment

# ------------------ TASK HISTORY ------------------
@router.get("/{task_id}/history", response_model=List[TaskHistoryDetail])
def read_task_history(task_id: str, current_user: User = Depends(get_current_active_user),
                      db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if not has_project_access(current_user, task.project_id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Not enough permissions to access this task")
    history = db.query(TaskHistory).filter(TaskHistory.task_id == task_id).order_by(
        TaskHistory.created_at.desc()).all()
    return [TaskHistoryDetail(**h.__dict__, user=h.user) for h in history]
