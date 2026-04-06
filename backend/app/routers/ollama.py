from __future__ import annotations

import re

import httpx
from fastapi import APIRouter, HTTPException

from ..config import settings

router = APIRouter(prefix="/api/ollama", tags=["ollama"])


@router.get("/status")
async def ollama_status() -> dict[str, object]:
    url = settings.ollama_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{url}/api/tags")
        return {
            "connected": response.status_code == 200,
            "url": url,
            "status_code": response.status_code,
        }
    except Exception as exc:
        return {"connected": False, "url": url, "error": str(exc)}


@router.post("/generate")
def ollama_generate(payload: dict) -> dict[str, object]:
    prompt = (payload.get("prompt") or "").strip()
    scenes = [x.strip() for x in prompt.split("\n") if x.strip()]
    if not scenes and prompt:
        scenes = [prompt]
    if not scenes:
        scenes = ["No prompt provided"]
    return {
        "model": settings.ollama_model,
        "prompts": [f"Scene {i+1}: {line}" for i, line in enumerate(scenes)],
    }


@router.post("/generate-prompt")
async def generate_prompt(data: dict) -> dict[str, str]:
    idea = str(data.get("idea", "")).strip()
    if not idea:
        raise HTTPException(status_code=400, detail="idea is required")

    system = (
        "You are a professional prompt engineer for image/video generation AI. "
        "Generate a detailed, descriptive prompt in English based on the user's idea. "
        "Return only the prompt, nothing else."
    )

    try:
        base = settings.ollama_url.rstrip("/")
        timeout = httpx.Timeout(connect=10.0, read=120.0, write=30.0, pool=30.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            tags_resp = await client.get(f"{base}/api/tags")
            tags_resp.raise_for_status()
            tags = tags_resp.json().get("models", [])
            available_models = [
                str(item.get("name", "")).strip()
                for item in tags
                if isinstance(item, dict) and str(item.get("name", "")).strip()
            ]

            model = settings.ollama_model
            if available_models and model not in available_models:
                model = available_models[0]

            response = await client.post(
                f"{base}/api/generate",
                json={
                    "model": model,
                    "prompt": f"Generate a detailed image generation prompt for: {idea}",
                    "system": system,
                    "stream": False,
                },
            )
            response.raise_for_status()
            payload = response.json()
            prompt = str(payload.get("response", "")).strip()

        return {"prompt": prompt}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/generate-prompts")
async def generate_prompts(data: dict) -> dict[str, object]:
    idea = str(data.get("idea", "")).strip()
    count = int(data.get("count", 1))
    if not idea:
        raise HTTPException(status_code=400, detail="idea is required")
    if count < 1:
        raise HTTPException(status_code=400, detail="count must be >= 1")
    if count > 200:
        raise HTTPException(status_code=400, detail="count must be <= 200")

    system = (
        "You are a professional prompt engineer for image generation AI. "
        "Generate diverse, detailed prompts in English."
    )
    user_prompt = (
        f"Generate exactly {count} detailed image generation prompts for this idea: {idea}.\n"
        "Return only numbered list, one prompt per line."
    )

    try:
        base = settings.ollama_url.rstrip("/")
        timeout = httpx.Timeout(connect=10.0, read=120.0, write=30.0, pool=30.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            tags_resp = await client.get(f"{base}/api/tags")
            tags_resp.raise_for_status()
            tags = tags_resp.json().get("models", [])
            available_models = [
                str(item.get("name", "")).strip()
                for item in tags
                if isinstance(item, dict) and str(item.get("name", "")).strip()
            ]

            model = settings.ollama_model
            if available_models and model not in available_models:
                model = available_models[0]

            response = await client.post(
                f"{base}/api/generate",
                json={
                    "model": model,
                    "prompt": user_prompt,
                    "system": system,
                    "stream": False,
                },
            )
            response.raise_for_status()
            payload = response.json()
            raw = str(payload.get("response", "")).strip()

        lines = [line.strip() for line in raw.splitlines() if line.strip()]
        prompts: list[str] = []
        for line in lines:
            cleaned = re.sub(r"^\s*(\d+[\).\:-]\s*|[-*]\s*)", "", line).strip()
            if cleaned:
                prompts.append(cleaned)
        if len(prompts) < count:
            prompts.extend([f"{idea}, detailed cinematic composition"] * (count - len(prompts)))
        prompts = prompts[:count]
        return {"prompts": prompts, "model": model}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
