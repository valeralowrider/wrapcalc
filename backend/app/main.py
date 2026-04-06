from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import Base, engine
from .routers import (
    auth,
    comfyui,
    faceswap,
    files,
    ollama,
    photo,
    pipeline,
    projects,
    queue,
    settings as settings_router,
    stealth,
    video,
)
from .runtime import queue_manager
from .state import set_output_folder


def ensure_sqlite_storage() -> None:
    db_url = settings.database_url
    if not db_url.startswith("sqlite:///"):
        return
    raw_path = db_url.removeprefix("sqlite:///")
    if not raw_path or raw_path == ":memory:":
        return
    db_path = Path(raw_path).expanduser()
    db_path.parent.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_sqlite_storage()
    Base.metadata.create_all(bind=engine)
    set_output_folder(settings.default_output_folder)
    await queue_manager.start()
    try:
        yield
    finally:
        await queue_manager.stop()


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
frontend_dist = Path(__file__).resolve().parents[2] / "dist"
FRONTEND_DIST = frontend_dist

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/")
def root():
    index = frontend_dist / "index.html"
    if index.exists():
        return FileResponse(index)
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "output_folder": os.path.abspath(settings.default_output_folder),
        "frontend_dist_found": False,
    }


app.include_router(projects.router)
app.include_router(queue.router)
app.include_router(photo.router)
app.include_router(video.router)
app.include_router(pipeline.router)
app.include_router(faceswap.router)
app.include_router(comfyui.router)
app.include_router(ollama.router)
app.include_router(settings_router.router)
app.include_router(files.router)
app.include_router(auth.router)
app.include_router(stealth.router)

assets_dir = frontend_dist / "assets"
if assets_dir.exists():
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")


@app.middleware("http")
async def no_cache_middleware(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/assets/"):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    if full_path.startswith(("api/", "ws/")):
        raise HTTPException(status_code=404)
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return FileResponse(
            str(index),
            headers={
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "Pragma": "no-cache",
                "Expires": "0",
            },
        )
    return {"error": "Frontend not built"}
