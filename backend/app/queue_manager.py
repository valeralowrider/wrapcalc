from __future__ import annotations

import asyncio
import json
import os
from collections import defaultdict
from datetime import datetime
from typing import Any

from fastapi import WebSocket

from .database import SessionLocal
from .models import Task
from .state import get_output_folder


class WebSocketHub:
    def __init__(self) -> None:
        self.queue_clients: set[WebSocket] = set()
        self.task_clients: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect_queue(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.queue_clients.add(websocket)

    async def connect_task(self, task_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.task_clients[task_id].add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self.queue_clients.discard(websocket)
        for task_id in list(self.task_clients):
            clients = self.task_clients[task_id]
            clients.discard(websocket)
            if not clients:
                self.task_clients.pop(task_id, None)

    async def broadcast_queue(self, payload: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        for ws in self.queue_clients:
            try:
                await ws.send_text(json.dumps(payload))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    async def broadcast_task(self, task_id: str, payload: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        for ws in self.task_clients.get(task_id, set()):
            try:
                await ws.send_text(json.dumps(payload))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


class QueueManager:
    def __init__(self, max_concurrent: int = 3) -> None:
        self._queue: asyncio.Queue[str] = asyncio.Queue()
        self._workers: list[asyncio.Task[Any]] = []
        self._max_concurrent = max(1, max_concurrent)
        self._cancel_requests: set[str] = set()
        self.hub = WebSocketHub()

    async def start(self) -> None:
        if self._workers:
            return
        for i in range(self._max_concurrent):
            self._workers.append(asyncio.create_task(self._worker_loop(i)))

    async def stop(self) -> None:
        for worker in self._workers:
            worker.cancel()
        self._workers.clear()

    async def enqueue(self, task_id: str) -> None:
        await self._queue.put(task_id)
        await self.publish_queue_snapshot()

    def cancel(self, task_id: str) -> None:
        self._cancel_requests.add(task_id)

    async def _worker_loop(self, worker_id: int) -> None:
        while True:
            task_id = await self._queue.get()
            try:
                await self._run_task(task_id, worker_id)
            finally:
                self._queue.task_done()
                await self.publish_queue_snapshot()

    async def _run_task(self, task_id: str, worker_id: int) -> None:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if not task:
                return
            if task.status in {"done", "error", "cancelled"}:
                return
            task.status = "running"
            task.started_at = datetime.utcnow()
            task.progress = 0
            task.eta_seconds = 12
            db.commit()

        await self.publish_task_update(task_id)

        for step, eta in [(10, 10), (25, 8), (40, 6), (60, 4), (80, 2), (100, 0)]:
            await asyncio.sleep(0.7)
            with SessionLocal() as db:
                task = db.get(Task, task_id)
                if not task:
                    return
                if task_id in self._cancel_requests:
                    self._cancel_requests.discard(task_id)
                    task.status = "cancelled"
                    task.finished_at = datetime.utcnow()
                    task.eta_seconds = 0
                    db.commit()
                    await self.publish_task_update(task_id)
                    return

                task.progress = step
                task.eta_seconds = eta
                db.commit()

            await self.publish_task_update(task_id)

        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if not task:
                return
            if task.status == "cancelled":
                return
            task.status = "done"
            task.finished_at = datetime.utcnow()
            task.eta_seconds = 0
            task.result = self._build_fake_result(task, worker_id)
            db.commit()

        await self.publish_task_update(task_id)

    def _build_fake_result(self, task: Task, worker_id: int) -> dict[str, Any]:
        output_dir = get_output_folder()
        os.makedirs(output_dir, exist_ok=True)
        file_name = f"{task.type}_{task.id}.txt"
        file_path = os.path.join(output_dir, file_name)
        with open(file_path, "w", encoding="utf-8") as fp:
            fp.write(
                f"task_id={task.id}\n"
                f"type={task.type}\n"
                f"worker={worker_id}\n"
                f"created_at={datetime.utcnow().isoformat()}Z\n"
                f"params={json.dumps(task.params, ensure_ascii=False)}\n"
            )
        return {"artifacts": [file_path], "message": "Task completed (mock backend)."}

    async def publish_queue_snapshot(self) -> None:
        with SessionLocal() as db:
            queued = db.query(Task).filter(Task.status == "queued").count()
            running = db.query(Task).filter(Task.status == "running").count()
            done = db.query(Task).filter(Task.status == "done").count()
            error = db.query(Task).filter(Task.status == "error").count()
            cancelled = db.query(Task).filter(Task.status == "cancelled").count()
            payload = {
                "type": "queue.snapshot",
                "queued": queued,
                "running": running,
                "done": done,
                "error": error,
                "cancelled": cancelled,
                "timestamp": datetime.utcnow().isoformat() + "Z",
            }
        await self.hub.broadcast_queue(payload)

    async def publish_task_update(self, task_id: str) -> None:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if not task:
                return
            payload = {
                "type": "task.update",
                "task": {
                    "id": task.id,
                    "status": task.status,
                    "progress": task.progress,
                    "eta_seconds": task.eta_seconds,
                    "result": task.result or {},
                    "error_message": task.error_message,
                    "started_at": task.started_at.isoformat() + "Z" if task.started_at else None,
                    "finished_at": task.finished_at.isoformat() + "Z"
                    if task.finished_at
                    else None,
                },
                "timestamp": datetime.utcnow().isoformat() + "Z",
            }
        await self.hub.broadcast_task(task_id, payload)
        await self.publish_queue_snapshot()

