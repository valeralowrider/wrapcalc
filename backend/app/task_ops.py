from __future__ import annotations

import os
import shutil
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from .models import Task
from .queue_manager import QueueManager
from .state import get_output_folder


async def create_queued_task(
    db: Session, manager: QueueManager, task_type: str, params: dict[str, Any]
) -> Task:
    task = Task(type=task_type, status="queued", params=params or {}, created_at=datetime.utcnow())
    db.add(task)
    db.commit()
    db.refresh(task)
    await manager.enqueue(task.id)
    return task


def collect_task_artifacts(db: Session, ids: list[str]) -> list[str]:
    if not ids:
        return []
    tasks = db.query(Task).filter(Task.id.in_(ids)).all()
    paths: list[str] = []
    for task in tasks:
        for p in (task.result or {}).get("artifacts", []):
            if isinstance(p, str):
                paths.append(p)
    return paths


def save_artifacts(paths: list[str], folder: str | None) -> list[str]:
    target_folder = os.path.abspath(folder or get_output_folder())
    os.makedirs(target_folder, exist_ok=True)

    saved: list[str] = []
    for src in paths:
        if os.path.isfile(src):
            dst = os.path.join(target_folder, os.path.basename(src))
            shutil.copy2(src, dst)
            saved.append(dst)
    return saved

