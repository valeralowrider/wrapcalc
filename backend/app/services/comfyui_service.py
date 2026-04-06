from __future__ import annotations

import json
import random
import uuid
from typing import Awaitable, Callable

import httpx
import websockets

from ..config import settings
from .workflow_loader import load_workflow, ui_to_api_format

ProgressCallback = Callable[[int, str], Awaitable[None]] | None


async def upload_image_to_comfyui(image_bytes: bytes, filename: str) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            f"{settings.comfyui_url.rstrip('/')}/upload/image",
            files={"image": (filename, image_bytes, "image/jpeg")},
            data={"overwrite": "true"},
        )
        response.raise_for_status()
        result = response.json()
        return result["name"]


async def run_image_to_video(
    image_bytes: bytes,
    image_filename: str,
    prompt: str,
    width: int = 832,
    height: int = 480,
    duration_seconds: int = 3,
    seed: int | None = None,
    on_progress: ProgressCallback = None,
) -> str:
    comfyui_filename = await upload_image_to_comfyui(image_bytes, image_filename)

    workflow_ui = load_workflow("image_to_video_wan22.json")
    workflow_api = ui_to_api_format(workflow_ui)

    # Подставляем параметры
    workflow_api["113"]["inputs"]["image"] = comfyui_filename
    workflow_api["112"]["inputs"]["text"] = prompt
    workflow_api["203"]["inputs"]["value"] = int(width)
    workflow_api["204"]["inputs"]["value"] = int(height)
    workflow_api["205"]["inputs"]["value"] = max(1, min(5, int(duration_seconds)))
    workflow_api["114"]["inputs"]["noise_seed"] = (
        int(seed) if seed is not None else random.randint(0, 2**32 - 1)
    )
    workflow_api["122"]["inputs"]["filename_prefix"] = f"WanVideo_{uuid.uuid4().hex[:8]}"

    client_id = str(uuid.uuid4())
    prompt_id = await _queue_prompt(workflow_api, client_id)
    output_file = await _wait_for_completion(prompt_id, client_id, on_progress)
    return output_file


async def _queue_prompt(workflow: dict, client_id: str) -> str:
    payload = {"prompt": workflow, "client_id": client_id}
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            f"{settings.comfyui_url.rstrip('/')}/prompt",
            json=payload
        )
        if response.status_code == 400:
            raise RuntimeError(f"ComfyUI rejected workflow: {response.text}")
        response.raise_for_status()
        return response.json()["prompt_id"]


async def _wait_for_completion(
    prompt_id: str,
    client_id: str,
    on_progress: ProgressCallback = None,
) -> str:
    ws_url = (
        settings.comfyui_url.rstrip("/")
        .replace("http://", "ws://")
        .replace("https://", "wss://")
        + f"/ws?clientId={client_id}"
    )

    async with websockets.connect(ws_url, max_size=8 * 1024 * 1024) as ws:
        while True:
            message = await ws.recv()

            if isinstance(message, bytes):
                continue

            data = json.loads(message)
            msg_type = data.get("type")
            msg_data = data.get("data", {})

            if msg_type == "progress":
                value = int(msg_data.get("value", 0))
                max_val = max(int(msg_data.get("max", 1)), 1)
                progress = int((value / max_val) * 100)
                if on_progress:
                    await on_progress(progress, f"ComfyUI step {value}/{max_val}")

            elif msg_type == "execution_error":
                error = msg_data.get("exception_message", "ComfyUI execution error")
                raise RuntimeError(str(error))

            elif msg_type == "executing":
                # Когда node=None и prompt_id совпадает — генерация завершена
                if msg_data.get("node") is None and msg_data.get("prompt_id") == prompt_id:
                    break

    # Получаем результат из истории
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(
            f"{settings.comfyui_url.rstrip('/')}/history/{prompt_id}"
        )
        response.raise_for_status()
        history = response.json()

    outputs = history.get(prompt_id, {}).get("outputs", {})
    videos = outputs.get("122", {}).get("gifs", [])
    if videos:
        filename = videos[0].get("filename", "")
        subfolder = videos[0].get("subfolder", "")
        return f"{subfolder}/{filename}".lstrip("/")

    raise RuntimeError("Video file not found in ComfyUI history output.")

import asyncio


async def keep_alive_ping():
    """Пингует ComfyUI каждые 30 секунд чтобы сессия не закрывалась"""
    while True:
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                await client.get(f"{settings.comfyui_url}/system_stats")
        except:
            pass
        await asyncio.sleep(30)
