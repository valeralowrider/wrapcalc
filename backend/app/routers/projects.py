from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Project
from ..schemas import ProjectCreate, ProjectRead, ProjectUpdate
from ..services.project_service import delete_project as delete_recent_project
from ..services.project_service import get_projects as get_projects_service
from ..services.project_service import rename_project as rename_recent_project
from ..services.project_service import save_project_with_photos

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("/recent")
async def get_recent_projects() -> list[dict]:
    return await get_projects_service()


@router.delete("/recent/{project_id}")
async def delete_recent(project_id: str) -> dict[str, bool]:
    await delete_recent_project(project_id)
    return {"ok": True}


@router.get("")
async def list_projects() -> list[dict]:
    return await get_projects_service()


@router.post("/save")
async def save_project(payload: str = Form(...), photos: list[UploadFile] = File(default=[])) -> dict:
    try:
        parsed = json.loads(payload)
        if not isinstance(parsed, dict):
            raise ValueError("payload must be object")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {exc}") from exc
    return await save_project_with_photos(parsed, photos)


@router.get("/files/{project_id}/{filename}")
async def get_project_file(project_id: str, filename: str) -> FileResponse:
    file_path = Path(__file__).resolve().parents[2] / "projects" / project_id / "photos" / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(file_path))


@router.post("", response_model=ProjectRead)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)) -> Project:
    project = Project(
        name=payload.name,
        type=payload.type,
        modules=payload.modules,
        settings=payload.settings,
        created_at=datetime.utcnow(),
        last_used_at=datetime.utcnow(),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.put("/{project_id}", response_model=ProjectRead)
def update_project(
    project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)
) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if payload.name is not None:
        project.name = payload.name
    if payload.type is not None:
        project.type = payload.type
    if payload.modules is not None:
        project.modules = payload.modules
    if payload.settings is not None:
        project.settings = payload.settings
    project.last_used_at = datetime.utcnow()

    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}")
async def delete_project(project_id: str, db: Session = Depends(get_db)) -> dict[str, object]:
    await delete_recent_project(project_id)
    project = db.get(Project, project_id)
    if project:
        db.delete(project)
        db.commit()
    return {"ok": True}


@router.patch("/{project_id}")
async def rename_project(project_id: str, data: dict, db: Session = Depends(get_db)) -> dict[str, bool]:
    await rename_recent_project(project_id, str(data.get("name", "")))

    project = db.get(Project, project_id)
    if project and data.get("name"):
        project.name = str(data["name"]).strip()
        db.commit()

    return {"ok": True}
