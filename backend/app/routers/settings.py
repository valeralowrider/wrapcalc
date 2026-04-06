from __future__ import annotations

import json
import os
from pathlib import Path

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Task

router = APIRouter(prefix="/api/settings", tags=["settings"])


def _save_setting(key: str, value: str) -> None:
    env_path = Path(__file__).parent.parent.parent / ".env"
    lines: list[str] = []
    found = False

    if env_path.exists():
        with open(env_path, "r", encoding="utf-8") as f:
            lines = f.readlines()

    new_lines: list[str] = []
    for line in lines:
        if line.startswith(f"{key}="):
            new_lines.append(f"{key}={value}\n")
            found = True
        else:
            new_lines.append(line)

    if not found:
        new_lines.append(f"{key}={value}\n")

    with open(env_path, "w", encoding="utf-8") as f:
        f.writelines(new_lines)


def _normalize_hive_secret(raw_key: str) -> str:
    key = raw_key.strip()
    if not key:
        return ""
    # If user pasted old AccessKeyID:SecretKey, keep only SecretKey for V3.
    if ":" in key:
        return key.split(":", 1)[1].strip()
    return key


@router.get("/output-folder")
async def get_output_folder() -> dict[str, str]:
    return {"folder": settings.comfyui_output_dir}


@router.post("/output-folder")
async def set_output_folder(data: dict) -> dict[str, object]:
    new_folder = str(data.get("folder", "")).strip()
    if not new_folder:
        raise HTTPException(status_code=400, detail="Folder path is required")
    if not os.path.exists(new_folder):
        os.makedirs(new_folder, exist_ok=True)

    _save_setting("COMFYUI_OUTPUT_DIR", new_folder)
    settings.comfyui_output_dir = new_folder
    return {"folder": new_folder, "ok": True}


@router.get("/output-folder/browse")
async def browse_output_folders(path: str = "C:\\") -> dict[str, object]:
    try:
        folders = []
        for entry in os.scandir(path):
            if entry.is_dir():
                folders.append({"name": entry.name, "path": entry.path})
        folders.sort(key=lambda item: item["name"].lower())
        return {"current": path, "folders": folders[:50]}
    except (FileNotFoundError, PermissionError, OSError):
        return {"current": path, "folders": []}


@router.post("/telegram")
async def save_telegram(data: dict) -> dict[str, object]:
    token = str(data.get("token", "")).strip()
    if not token:
        raise HTTPException(status_code=400, detail="Token cannot be empty")
    _save_setting("TELEGRAM_BOT_TOKEN", token)
    return {"ok": True, "token": f"{token[:10]}..."}


@router.get("/telegram")
async def get_telegram() -> dict[str, object]:
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    return {
        "configured": bool(token),
        "token_preview": f"{token[:10]}..." if token else "",
    }


@router.post("/hive")
async def save_hive_key(data: dict) -> dict[str, object]:
    raw_api_key = str(data.get("api_key", "")).strip()
    api_key = _normalize_hive_secret(raw_api_key)
    if not api_key:
        raise HTTPException(status_code=400, detail="HIVE API key cannot be empty")
    _save_setting("HIVE_API_KEY", api_key)
    settings.hive_api_key = api_key
    return {
        "ok": True,
        "configured": True,
        "key_preview": f"***{api_key[-4:] if len(api_key) >= 4 else ''}",
    }


@router.get("/hive")
async def get_hive_key_state() -> dict[str, object]:
    api_key = _normalize_hive_secret(settings.hive_api_key)
    return {
        "configured": bool(api_key),
        "key_preview": f"***{api_key[-4:] if len(api_key) >= 4 else ''}" if api_key else "",
    }


@router.get("/hive/status")
async def get_hive_status() -> dict[str, object]:
    api_key = _normalize_hive_secret(settings.hive_api_key)
    if not api_key:
        return {
            "connected": False,
            "url": "https://api.thehive.ai",
            "error": "HIVE_API_KEY не настроен",
        }

    base_url = "https://api.thehive.ai"
    endpoint = f"{base_url}/api/v3/hive/ai-generated-and-deepfake-content-detection"
    payload = {"media_metadata": False, "input": []}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
        if response.status_code in {401, 403}:
            return {
                "connected": False,
                "url": base_url,
                "status_code": response.status_code,
                "error": response.text[:200],
            }
        if response.status_code in {200, 400, 404, 405, 415, 422}:
            return {"connected": True, "url": base_url}
        return {
            "connected": False,
            "url": base_url,
            "status_code": response.status_code,
            "error": response.text[:200],
        }
    except httpx.TimeoutException:
        return {
            "connected": False,
            "url": base_url,
            "error": "Hive API timeout",
        }
    except httpx.RequestError as exc:
        return {
            "connected": False,
            "url": base_url,
            "error": str(exc),
        }


def _pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


@router.get("/runtime-status")
async def get_runtime_status(db: Session = Depends(get_db)) -> dict[str, object]:
    tasks = db.query(Task).all()
    status_counts = {
        "queued": sum(1 for t in tasks if t.status == "queued"),
        "running": sum(1 for t in tasks if t.status == "running"),
        "done": sum(1 for t in tasks if t.status == "done"),
        "error": sum(1 for t in tasks if t.status == "error"),
        "cancelled": sum(1 for t in tasks if t.status == "cancelled"),
    }

    root_dir = Path(__file__).resolve().parents[3]
    lock_path = root_dir / ".vite-build.lock"

    build_lock: dict[str, object] = {
        "active": False,
        "path": str(lock_path),
    }
    if lock_path.exists():
        try:
            data = json.loads(lock_path.read_text(encoding="utf-8"))
            lock_pid = int(data.get("pid")) if data.get("pid") is not None else None
            is_alive = bool(lock_pid and _pid_alive(lock_pid))
            build_lock = {
                "active": is_alive,
                "pid": lock_pid,
                "created_at": data.get("created_at"),
                "path": str(lock_path),
            }
            if not is_alive:
                try:
                    lock_path.unlink(missing_ok=True)
                except OSError:
                    pass
        except (ValueError, TypeError, OSError, json.JSONDecodeError):
            build_lock = {
                "active": False,
                "invalid": True,
                "path": str(lock_path),
            }

    return {
        "backend_pid": os.getpid(),
        "tasks": status_counts,
        "build_lock": build_lock,
    }
