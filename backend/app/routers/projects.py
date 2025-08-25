from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ..core.database import get_db
from ..core.deps import get_current_active_user
from ..models.user import User
from ..models.project import Project, ProjectMember
from ..models.task import Task
from ..schemas.project import (
    Project as ProjectSchema,
    ProjectCreate,
    ProjectUpdate,
    ProjectDetail,
    ProjectMember as ProjectMemberSchema
)

router = APIRouter()


# --------------------- READ PROJECTS ---------------------
@router.get("/", response_model=List[ProjectDetail])
def read_projects(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get list of projects accessible to current user."""
    if current_user.role in ["admin", "manager"]:
        projects_query = db.query(Project)
    else:
        projects_query = db.query(Project).join(ProjectMember).filter(
            (ProjectMember.user_id == current_user.id) | (Project.created_by == current_user.id)
        )
    
    projects = projects_query.offset(skip).limit(limit).all()
    
    result = []
    for project in projects:
        task_count = db.query(Task).filter(Task.project_id == project.id).count()
        completed_task_count = db.query(Task).filter(
            Task.project_id == project.id,
            Task.status == "done"
        ).count()
        
        members = db.query(User).join(ProjectMember).filter(
            ProjectMember.project_id == project.id
        ).all()
        
        result.append(ProjectDetail(
            **project.__dict__,
            creator=project.creator,
            members=members,
            task_count=task_count,
            completed_task_count=completed_task_count
        ))
    
    return result


# --------------------- CREATE PROJECT ---------------------
@router.post("/", response_model=ProjectSchema)
def create_project(
    project_data: ProjectCreate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new project."""
    if current_user.role not in ["admin", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to create projects"
        )
    
    db_project = Project(
        name=project_data.name,
        description=project_data.description,
        status=project_data.status,
        start_date=project_data.start_date,
        end_date=project_data.end_date,
        created_by=current_user.id
    )
    
    db.add(db_project)
    db.commit()
    db.refresh(db_project)
    
    # Add members
    if project_data.member_ids:
        for member_id in project_data.member_ids:
            member = db.query(User).filter(User.id == member_id).first()
            if member:
                db.add(ProjectMember(project_id=db_project.id, user_id=member_id))
    
    # Add creator as a member
    db.add(ProjectMember(project_id=db_project.id, user_id=current_user.id))
    db.commit()
    
    return db_project


# --------------------- READ PROJECT BY ID ---------------------
@router.get("/{project_id}", response_model=ProjectDetail)
def read_project(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get project by ID."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    
    if current_user.role not in ["admin", "manager"]:
        member = db.query(ProjectMember).filter(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == current_user.id
        ).first()
        if not member and project.created_by != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to access this project"
            )
    
    task_count = db.query(Task).filter(Task.project_id == project.id).count()
    completed_task_count = db.query(Task).filter(
        Task.project_id == project.id,
        Task.status == "done"
    ).count()
    
    members = db.query(User).join(ProjectMember).filter(
        ProjectMember.project_id == project.id
    ).all()
    
    return ProjectDetail(
        **project.__dict__,
        creator=project.creator,
        members=members,
        task_count=task_count,
        completed_task_count=completed_task_count
    )


# --------------------- UPDATE PROJECT ---------------------
@router.put("/{project_id}", response_model=ProjectSchema)
def update_project(
    project_id: str,
    project_update: ProjectUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Update project by ID."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    
    if current_user.role not in ["admin", "manager"] and project.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions to update this project")
    
    update_data = project_update.dict(exclude_unset=True, exclude={"member_ids"})
    for field, value in update_data.items():
        setattr(project, field, value)
    
    if project_update.member_ids is not None:
        db.query(ProjectMember).filter(ProjectMember.project_id == project_id).delete()
        for member_id in project_update.member_ids:
            member = db.query(User).filter(User.id == member_id).first()
            if member:
                db.add(ProjectMember(project_id=project_id, user_id=member_id))
    
    db.commit()
    db.refresh(project)
    
    return project


# --------------------- DELETE PROJECT ---------------------
@router.delete("/{project_id}")
def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Delete project by ID."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    
    if current_user.role != "admin" and project.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions to delete this project")
    
    db.delete(project)
    db.commit()
    
    return {"message": "Project deleted successfully"}


# --------------------- ADD PROJECT MEMBER ---------------------
@router.post("/{project_id}/members/{user_id}", response_model=ProjectMemberSchema)
def add_project_member(
    project_id: str,
    user_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Add member to project."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    
    if current_user.role not in ["admin", "manager"] and project.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions to add members to this project")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    existing_member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user_id
    ).first()
    if existing_member:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User is already a member of this project")
    
    project_member = ProjectMember(project_id=project_id, user_id=user_id)
    db.add(project_member)
    db.commit()
    db.refresh(project_member)
    
    return project_member


# --------------------- REMOVE PROJECT MEMBER ---------------------
@router.delete("/{project_id}/members/{user_id}")
def remove_project_member(
    project_id: str,
    user_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Remove member from project."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    
    if current_user.role not in ["admin", "manager"] and project.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions to remove members from this project")
    
    if user_id == project.created_by:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot remove project creator from project")
    
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user_id
    ).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User is not a member of this project")
    
    db.delete(member)
    db.commit()
    
    return {"message": "Member removed successfully"}
