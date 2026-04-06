from __future__ import annotations

import os

from fastapi import APIRouter, HTTPException

from ..schemas import FolderSetRequest
from ..state import get_output_folder, set_output_folder

router = APIRouter(prefix="/api/files", tags=["files"])


@router.get("/folder/browse")
def browse_folders(path: str | None = None) -> dict[str, object]:
    root = os.path.abspath(path or ".")
    if not os.path.isdir(root):
        raise HTTPException(status_code=400, detail="Folder does not exist")

    items = []
    for name in sorted(os.listdir(root)):
        full = os.path.join(root, name)
        if os.path.isdir(full):
            items.append({"name": name, "path": full})
    return {"current": root, "folders": items}


@router.post("/folder/set")
def set_folder(payload: FolderSetRequest) -> dict[str, str]:
    current = set_output_folder(payload.folder)
    return {"current_folder": current}


@router.get("/folder/current")
def current_folder() -> dict[str, str]:
    return {"current_folder": get_output_folder()}

