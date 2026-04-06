from __future__ import annotations

import re

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..runtime import queue_manager
from ..schemas import ParamsRequest, PipelineParseRequest, PipelineParseResponse, TaskRead
from ..task_ops import create_queued_task

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.post("/parse", response_model=PipelineParseResponse)
def parse_scenario(payload: PipelineParseRequest) -> PipelineParseResponse:
    text = payload.scenario.strip()
    chunks = [x.strip() for x in re.split(r"[\n\.]+", text) if x.strip()]
    scenes = [{"id": idx + 1, "prompt": chunk, "status": "draft"} for idx, chunk in enumerate(chunks)]
    if not scenes:
        scenes = [{"id": 1, "prompt": "Empty scenario", "status": "draft"}]
    return PipelineParseResponse(scenes=scenes)


@router.post("/generate/images")
async def generate_pipeline_images(payload: dict, db: Session = Depends(get_db)) -> dict[str, object]:
    scenes = payload.get("scenes", [])
    created: list[str] = []
    for scene in scenes:
        task = await create_queued_task(
            db, queue_manager, "pipeline_image", {"scene": scene, "session": payload.get("session")}
        )
        created.append(task.id)
    return {"task_ids": created, "count": len(created)}


@router.post("/scene/{scene_id}/regen", response_model=TaskRead)
async def regen_scene(scene_id: str, payload: ParamsRequest, db: Session = Depends(get_db)) -> TaskRead:
    params = {"scene_id": scene_id, **(payload.params or {})}
    task = await create_queued_task(db, queue_manager, "pipeline_image_regen", params)
    return TaskRead.model_validate(task)


@router.put("/scene/{scene_id}/prompt")
def update_scene_prompt(scene_id: str, payload: dict) -> dict[str, object]:
    return {"scene_id": scene_id, "prompt": payload.get("prompt", ""), "status": "updated"}


@router.delete("/scene/{scene_id}")
def delete_scene(scene_id: str) -> dict[str, str]:
    return {"scene_id": scene_id, "status": "excluded"}


@router.post("/scene/add")
def add_scene(payload: dict) -> dict[str, object]:
    return {"status": "added", "scene": payload}


@router.post("/generate/videos")
async def generate_pipeline_videos(payload: dict, db: Session = Depends(get_db)) -> dict[str, object]:
    scenes = payload.get("scenes", [])
    created: list[str] = []
    for scene in scenes:
        task = await create_queued_task(
            db, queue_manager, "pipeline_video", {"scene": scene, "session": payload.get("session")}
        )
        created.append(task.id)
    return {"task_ids": created, "count": len(created)}


@router.post("/video/{video_id}/regen", response_model=TaskRead)
async def regen_video(video_id: str, payload: ParamsRequest, db: Session = Depends(get_db)) -> TaskRead:
    params = {"video_id": video_id, **(payload.params or {})}
    task = await create_queued_task(db, queue_manager, "pipeline_video_regen", params)
    return TaskRead.model_validate(task)
