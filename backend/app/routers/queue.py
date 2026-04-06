from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Task
from ..runtime import queue_manager
from ..schemas import QueueAddRequest, TaskRead
from ..task_ops import create_queued_task

router = APIRouter(tags=["queue"])


@router.get("/api/queue", response_model=list[TaskRead])
def list_queue(db: Session = Depends(get_db)) -> list[Task]:
    return db.query(Task).order_by(Task.created_at.desc()).all()


@router.post("/api/queue/add", response_model=TaskRead)
async def add_to_queue(payload: QueueAddRequest, db: Session = Depends(get_db)) -> Task:
    return await create_queued_task(db, queue_manager, payload.type, payload.params)


@router.get("/api/queue/{task_id}/status", response_model=TaskRead)
def task_status(task_id: str, db: Session = Depends(get_db)) -> Task:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.post("/api/queue/{task_id}/cancel", response_model=TaskRead)
async def cancel_task(task_id: str, db: Session = Depends(get_db)) -> Task:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.status == "queued":
        task.status = "cancelled"
        task.eta_seconds = 0
        db.commit()
        db.refresh(task)
        await queue_manager.publish_task_update(task_id)
        return task

    if task.status == "running":
        queue_manager.cancel(task_id)
    return task


@router.delete("/api/queue/{task_id}")
def delete_task(task_id: str, db: Session = Depends(get_db)) -> dict[str, str]:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"status": "deleted"}


@router.websocket("/ws/queue")
async def ws_queue(websocket: WebSocket) -> None:
    await queue_manager.hub.connect_queue(websocket)
    await queue_manager.publish_queue_snapshot()
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        queue_manager.hub.disconnect(websocket)


@router.websocket("/ws/queue/{task_id}")
async def ws_task(task_id: str, websocket: WebSocket) -> None:
    await queue_manager.hub.connect_task(task_id, websocket)
    await queue_manager.publish_task_update(task_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        queue_manager.hub.disconnect(websocket)

