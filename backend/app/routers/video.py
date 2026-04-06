from __future__ import annotations

import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.orm import Session

from ..config import settings
from ..database import SessionLocal, get_db
from ..models import Task
from ..runtime import queue_manager
from ..schemas import ParamsRequest, SaveRequest, TaskRead
from ..services.comfyui_service import run_image_to_video
from ..services.project_service import add_project
from ..task_ops import collect_task_artifacts, create_queued_task, save_artifacts

router = APIRouter(prefix="/api/video", tags=["video"])

AspectRatio = Literal["9:16", "16:9", "1:1"]
Quality = Literal["draft", "standard", "high"]

RESOLUTIONS: dict[AspectRatio, list[tuple[int, int]]] = {
    "9:16": [(480, 832), (576, 1024), (720, 1280)],
    "16:9": [(832, 480), (1024, 576), (1280, 720)],
    "1:1": [(512, 512), (640, 640), (768, 768)],
}
QUALITY_INDEX: dict[Quality, int] = {"draft": 0, "standard": 1, "high": 2}


@router.post("/from-image")
async def video_from_image(
    background_tasks: BackgroundTasks,
    image: UploadFile = File(...),
    prompt: str = Form(...),
    aspect_ratio: AspectRatio = Form("16:9"),
    quality: Quality = Form("standard"),
    duration_seconds: int = Form(3),
    seed: int | None = Form(None),
) -> dict[str, str]:
    if not prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt is required.")
    if duration_seconds < 1 or duration_seconds > 5:
        raise HTTPException(status_code=400, detail="duration_seconds must be in range 1..5")

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")

    width, height = _pick_resolution(aspect_ratio, quality)
    task_id = str(uuid.uuid4())

    with SessionLocal() as db:
        task = Task(
            id=task_id,
            type="image_to_video_wan22",
            status="queued",
            progress=0,
            eta_seconds=0,
            params={
                "prompt": prompt,
                "aspect_ratio": aspect_ratio,
                "quality": quality,
                "width": width,
                "height": height,
                "duration_seconds": duration_seconds,
                "filename": image.filename,
            },
            result={},
            created_at=datetime.utcnow(),
        )
        db.add(task)
        db.commit()

    await queue_manager.publish_task_update(task_id)

    background_tasks.add_task(
        _run_video_task,
        task_id,
        image_bytes,
        image.filename or f"input_{uuid.uuid4().hex}.jpg",
        prompt,
        width,
        height,
        duration_seconds,
        seed,
    )

    return {"task_id": task_id, "status": "queued"}


@router.post("/first-last-frame")
async def generate_first_last_frame(
    background_tasks: BackgroundTasks,
    first_image: UploadFile = File(...),
    last_image: UploadFile = File(...),
    prompt: str = Form(""),
    aspect_ratio: AspectRatio = Form("16:9"),
    quality: Quality = Form("standard"),
    duration_seconds: int = Form(3),
) -> dict[str, str]:
    """
    Генерация видео по первому и последнему кадру.
    Пока используется тот же pipeline что image-to-video (по первому кадру).
    """
    if duration_seconds < 1 or duration_seconds > 5:
        raise HTTPException(status_code=400, detail="duration_seconds must be in range 1..5")

    first_bytes = await first_image.read()
    if not first_bytes:
        raise HTTPException(status_code=400, detail="First image is empty.")

    last_bytes = await last_image.read()
    if not last_bytes:
        raise HTTPException(status_code=400, detail="Last image is empty.")

    width, height = _pick_resolution(aspect_ratio, quality)
    task_id = str(uuid.uuid4())
    first_filename = first_image.filename or f"first_{uuid.uuid4().hex}.jpg"
    last_filename = last_image.filename or f"last_{uuid.uuid4().hex}.jpg"

    with SessionLocal() as db:
        task = Task(
            id=task_id,
            type="first_last_video",
            status="queued",
            progress=0,
            eta_seconds=0,
            params={
                "prompt": prompt,
                "aspect_ratio": aspect_ratio,
                "quality": quality,
                "width": width,
                "height": height,
                "duration_seconds": duration_seconds,
                "first_filename": first_filename,
                "last_filename": last_filename,
                "note": "Temporary implementation uses first frame as input.",
            },
            result={},
            created_at=datetime.utcnow(),
        )
        db.add(task)
        db.commit()

    await queue_manager.publish_task_update(task_id)

    background_tasks.add_task(
        _run_video_task,
        task_id,
        first_bytes,
        first_filename,
        prompt,
        width,
        height,
        duration_seconds,
        None,
    )
    return {"task_id": task_id, "status": "queued"}


@router.post("/motion-control")
async def motion_control(
    background_tasks: BackgroundTasks,
    character_image: UploadFile = File(...),
    reference_video: UploadFile = File(...),
    prompt: str = Form(""),
    aspect_ratio: AspectRatio = Form("9:16"),
    quality: Quality = Form("standard"),
) -> dict[str, str]:
    """
    Motion Control — перенос движений с видео на персонажа.
    Пока используется image-to-video workflow от фото персонажа.
    """
    char_bytes = await character_image.read()
    if not char_bytes:
        raise HTTPException(status_code=400, detail="Character image is empty.")

    ref_bytes = await reference_video.read()
    if not ref_bytes:
        raise HTTPException(status_code=400, detail="Reference video is empty.")

    width, height = _pick_resolution(aspect_ratio, quality)
    char_filename = character_image.filename or f"char_{uuid.uuid4().hex}.jpg"

    os.makedirs("uploads", exist_ok=True)
    safe_ref_name = reference_video.filename or "reference.mp4"
    ref_filename = f"ref_{uuid.uuid4().hex}_{safe_ref_name}"
    ref_path = os.path.join("uploads", ref_filename)
    with open(ref_path, "wb") as fp:
        fp.write(ref_bytes)

    motion_prompt = prompt or "character dancing, smooth motion, high quality, cinematic"
    task_id = str(uuid.uuid4())

    with SessionLocal() as db:
        task = Task(
            id=task_id,
            type="motion_control",
            status="queued",
            progress=0,
            eta_seconds=0,
            params={
                "prompt": motion_prompt,
                "aspect_ratio": aspect_ratio,
                "quality": quality,
                "width": width,
                "height": height,
                "reference_video": ref_filename,
            },
            result={},
            created_at=datetime.utcnow(),
        )
        db.add(task)
        db.commit()

    await queue_manager.publish_task_update(task_id)

    background_tasks.add_task(
        _run_video_task,
        task_id,
        char_bytes,
        char_filename,
        motion_prompt,
        width,
        height,
        3,
        None,
    )

    return {"task_id": task_id, "status": "queued"}


@router.get("/result/{task_id}", response_model=TaskRead)
async def get_video_result(task_id: str, db: Session = Depends(get_db)) -> Task:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/download/{task_id}")
async def download_video(task_id: str, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        return JSONResponse(status_code=404, content={"error": "Task not found"})
    if task.status != "done":
        return JSONResponse(status_code=409, content={"error": "Video is not ready"})

    output_file = (task.result or {}).get("output_file")
    if not output_file:
        return JSONResponse(status_code=404, content={"error": "Output file missing"})

    full_path = (Path(settings.comfyui_output_dir) / str(output_file)).resolve()
    if not full_path.exists() or not full_path.is_file():
        return JSONResponse(status_code=404, content={"error": "Video file not found on disk"})

    return FileResponse(
        path=str(full_path),
        media_type="video/mp4",
        filename=full_path.name,
    )


@router.post("/from-lora", response_model=TaskRead)
async def video_from_lora(payload: ParamsRequest, db: Session = Depends(get_db)) -> Task:
    return await create_queued_task(db, queue_manager, "video_from_lora", payload.params)


@router.post("/from-prompt", response_model=TaskRead)
async def video_from_prompt(payload: ParamsRequest, db: Session = Depends(get_db)) -> Task:
    return await create_queued_task(db, queue_manager, "video_from_prompt", payload.params)


@router.post("/save")
def save_video(payload: SaveRequest, db: Session = Depends(get_db)) -> dict[str, object]:
    ids = payload.ids if isinstance(payload.ids, list) else []
    if payload.ids == "all":
        ids = [
            task.id
            for task in db.query(Task).filter(
                (Task.type.like("video%")) | (Task.type == "image_to_video_wan22")
            )
        ]
    saved = save_artifacts(collect_task_artifacts(db, ids), payload.folder)
    return {"saved_count": len(saved), "saved_paths": saved}


async def _run_video_task(
    task_id: str,
    image_bytes: bytes,
    image_filename: str,
    prompt: str,
    width: int,
    height: int,
    duration_seconds: int,
    seed: int | None,
) -> None:
    try:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if not task:
                return
            task.status = "running"
            task.started_at = datetime.utcnow()
            task.progress = 1
            task.eta_seconds = duration_seconds * 20
            db.commit()
        await queue_manager.publish_task_update(task_id)

        async def on_progress(progress: int, message: str) -> None:
            with SessionLocal() as db:
                task = db.get(Task, task_id)
                if not task:
                    return
                if task.status == "cancelled":
                    return
                task.progress = max(1, min(progress, 99))
                task.eta_seconds = max(0, int((100 - task.progress) / 8))
                task.error_message = message
                db.commit()
            await queue_manager.publish_task_update(task_id)

        output_file = await run_image_to_video(
            image_bytes=image_bytes,
            image_filename=image_filename,
            prompt=prompt,
            width=width,
            height=height,
            duration_seconds=duration_seconds,
            seed=seed,
            on_progress=on_progress,
        )

        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if not task:
                return
            task.status = "done"
            task.progress = 100
            task.eta_seconds = 0
            task.error_message = None
            task.finished_at = datetime.utcnow()
            task.result = {
                "output_file": output_file,
                "artifacts": [str((Path(settings.comfyui_output_dir) / output_file).resolve())],
            }
            db.commit()
        await queue_manager.publish_task_update(task_id)

        try:
            await add_project(
                {
                    "type": "image_to_video",
                    "name": f"Video {datetime.now().strftime('%d.%m %H:%M')}",
                    "task_id": task_id,
                    "output_file": output_file,
                    "thumbnail": image_filename,
                    "created_at": datetime.now().isoformat(),
                }
            )
        except Exception:
            # History persistence should not fail finished tasks.
            pass
    except Exception as exc:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if task:
                task.status = "error"
                task.progress = 0
                task.eta_seconds = 0
                task.error_message = str(exc)
                task.finished_at = datetime.utcnow()
                db.commit()
        await queue_manager.publish_task_update(task_id)


def _pick_resolution(aspect_ratio: AspectRatio, quality: Quality) -> tuple[int, int]:
    variants = RESOLUTIONS.get(aspect_ratio, RESOLUTIONS["16:9"])
    idx = min(max(QUALITY_INDEX.get(quality, 1), 0), len(variants) - 1)
    return variants[idx]
