from __future__ import annotations

import httpx
from fastapi import APIRouter

from ..config import settings

router = APIRouter(prefix="/api/comfyui", tags=["comfyui"])


@router.get("/status")
async def comfyui_status() -> dict[str, object]:
    url = settings.comfyui_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{url}/system_stats")
        return {"connected": response.status_code == 200, "url": url, "status_code": response.status_code}
    except Exception as exc:
        return {"connected": False, "url": url, "error": str(exc)}


@router.get("/models")
async def comfyui_models() -> dict[str, object]:
    url = settings.comfyui_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{url}/object_info/UNETLoader")
            response.raise_for_status()
            data = response.json()

        models = data.get("input", {}).get("required", {}).get("unet_name", [[]])[0]
        if not isinstance(models, list):
            models = []
        return {"models": models}
    except Exception as exc:
        return {"models": [], "error": str(exc)}


@router.get("/loras")
async def comfyui_loras() -> dict[str, object]:
    url = settings.comfyui_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{url}/object_info/LoraLoader")
            response.raise_for_status()
            data = response.json()

        loras = data.get("input", {}).get("required", {}).get("lora_name", [[]])[0]
        if not isinstance(loras, list):
            loras = []
        return {"loras": loras}
    except Exception as exc:
        return {"loras": [], "error": str(exc)}
