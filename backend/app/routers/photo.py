from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Task
from ..runtime import queue_manager
from ..schemas import ParamsRequest, SaveRequest, TaskRead
from ..task_ops import collect_task_artifacts, create_queued_task, save_artifacts

router = APIRouter(prefix="/api/photo", tags=["photo"])


@router.post("/generate", response_model=TaskRead)
async def generate_photo(payload: ParamsRequest, db: Session = Depends(get_db)) -> Task:
    return await create_queued_task(db, queue_manager, "photo", payload.params)


@router.post("/generate/lora", response_model=TaskRead)
async def generate_photo_lora(payload: ParamsRequest, db: Session = Depends(get_db)) -> Task:
    return await create_queued_task(db, queue_manager, "photo_lora", payload.params)


@router.post("/generate/reference", response_model=TaskRead)
async def generate_photo_reference(
    payload: ParamsRequest, db: Session = Depends(get_db)
) -> Task:
    return await create_queued_task(db, queue_manager, "photo_reference", payload.params)


@router.post("/regenerate/{item_id}", response_model=TaskRead)
async def regenerate_photo(
    item_id: str, payload: ParamsRequest, db: Session = Depends(get_db)
) -> Task:
    params = {"item_id": item_id, **(payload.params or {})}
    return await create_queued_task(db, queue_manager, "photo_regenerate", params)


@router.get("/results/{session_id}")
def photo_results(session_id: str, db: Session = Depends(get_db)) -> dict:
    tasks = (
        db.query(Task)
        .filter(Task.type.like("photo%"))
        .order_by(Task.created_at.desc())
        .limit(100)
        .all()
    )
    return {"session_id": session_id, "items": [TaskRead.model_validate(t) for t in tasks]}


@router.post("/save")
def save_photo(payload: SaveRequest, db: Session = Depends(get_db)) -> dict[str, object]:
    ids = payload.ids if isinstance(payload.ids, list) else []
    if payload.ids == "all":
        ids = [task.id for task in db.query(Task).filter(Task.type.like("photo%")).all()]
    saved = save_artifacts(collect_task_artifacts(db, ids), payload.folder)
    return {"saved_count": len(saved), "saved_paths": saved}


@router.delete("/{item_id}")
def delete_photo(item_id: str) -> dict[str, str]:
    return {"status": "deleted", "id": item_id}
