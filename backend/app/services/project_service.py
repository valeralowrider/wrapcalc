from __future__ import annotations

import json
from io import BytesIO
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import UploadFile
from PIL import Image, ImageOps

BASE_DIR = Path(__file__).resolve().parents[2]
PROJECTS_DIR = BASE_DIR / "projects"
PROJECTS_FILE = PROJECTS_DIR / "projects.json"


def _load_projects() -> list[dict]:
    if not PROJECTS_FILE.exists():
        return []
    with open(PROJECTS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_projects(projects: list[dict]) -> None:
    PROJECTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(PROJECTS_FILE, "w", encoding="utf-8") as f:
        json.dump(projects, f, ensure_ascii=False, indent=2)


def _project_id() -> str:
    return f"proj_{datetime.now().strftime('%Y%m%d%H%M%S%f')}"


def _slugify(name: str) -> str:
    value = "".join(ch if ch.isalnum() else "_" for ch in name.lower()).strip("_")
    return value[:50] or "photo"


async def _save_photo_as_webp(upload: UploadFile, target: Path) -> dict[str, Any]:
    raw = await upload.read()
    image = Image.open(BytesIO(raw))
    image = ImageOps.exif_transpose(image)

    # Resize large images to reduce weight.
    max_size = 1920
    if max(image.size) > max_size:
        image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)

    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGB")

    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, format="WEBP", quality=78, method=6)

    return {
        "filename": target.name,
        "width": image.size[0],
        "height": image.size[1],
        "bytes": target.stat().st_size,
    }


async def save_project_with_photos(payload: dict[str, Any], photos: list[UploadFile]) -> dict[str, Any]:
    project_id = str(payload.get("id") or _project_id())
    created_at = str(payload.get("created_at") or datetime.now().isoformat())

    project_dir = PROJECTS_DIR / project_id
    photos_dir = project_dir / "photos"
    project_dir.mkdir(parents=True, exist_ok=True)
    photos_dir.mkdir(parents=True, exist_ok=True)

    photos_meta: list[dict[str, Any]] = []
    for idx, photo in enumerate(photos):
        base_name = _slugify(photo.filename or f"photo_{idx+1}")
        filename = f"{idx+1:03d}_{base_name}.webp"
        target = photos_dir / filename
        meta = await _save_photo_as_webp(photo, target)
        photos_meta.append(
            {
                **meta,
                "url": f"/api/projects/files/{project_id}/{filename}",
            }
        )

    project_data = {
        **payload,
        "id": project_id,
        "created_at": created_at,
        "photos": photos_meta,
    }

    with open(project_dir / "project.json", "w", encoding="utf-8") as f:
        json.dump(project_data, f, ensure_ascii=False, indent=2)

    projects = _load_projects()
    projects = [p for p in projects if str(p.get("id")) != project_id]
    projects.insert(
        0,
        {
            "id": project_id,
            "name": project_data.get("name", f"Проект {project_id}"),
            "created_at": created_at,
            "total_price": project_data.get("totalPrice") or project_data.get("total_price"),
            "photos_count": len(photos_meta),
            "project_file": str((project_dir / "project.json").relative_to(BASE_DIR)),
        },
    )
    _save_projects(projects[:500])
    return project_data


async def add_project(project: dict) -> dict:
    projects = _load_projects()
    project["id"] = _project_id()
    project["created_at"] = project.get("created_at") or datetime.now().isoformat()
    projects.insert(0, project)
    _save_projects(projects[:500])
    return project


async def get_projects() -> list[dict]:
    return _load_projects()


async def delete_project(project_id: str) -> None:
    projects = _load_projects()
    filtered = [p for p in projects if p.get("id") != project_id]
    _save_projects(filtered)


async def rename_project(pid: str, name: str) -> None:
    next_name = name.strip()
    if not next_name:
        return
    projects = _load_projects()
    for project in projects:
        if project.get("id") == pid:
            project["name"] = next_name
            break
    _save_projects(projects)


async def save_recent_project(project: dict) -> dict:
    return await add_project(project)


async def get_recent_projects() -> list[dict]:
    return await get_projects()
