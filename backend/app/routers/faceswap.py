from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..runtime import queue_manager
from ..schemas import ParamsRequest, SaveRequest, TaskRead
from ..task_ops import collect_task_artifacts, create_queued_task, save_artifacts

router = APIRouter(prefix="/api/faceswap", tags=["faceswap"])


@router.post("/detect")
def detect_faces(payload: dict) -> dict[str, object]:
    sample_faces = [
        {"id": 1, "bbox": [120, 80, 140, 160], "confidence": 0.98},
        {"id": 2, "bbox": [340, 90, 130, 150], "confidence": 0.95},
    ]
    return {"faces": sample_faces, "input": payload}


@router.post("/run", response_model=TaskRead)
async def run_faceswap(payload: ParamsRequest, db: Session = Depends(get_db)):
    return await create_queued_task(db, queue_manager, "faceswap", payload.params)


@router.post("/save")
def save_faceswap(payload: SaveRequest, db: Session = Depends(get_db)) -> dict[str, object]:
    ids = payload.ids if isinstance(payload.ids, list) else []
    if payload.ids == "all":
        ids = [task.id for task in db.query(Task).filter(Task.type == "faceswap").all()]
    saved = save_artifacts(collect_task_artifacts(db, ids), payload.folder)
    return {"saved_count": len(saved), "saved_paths": saved}
