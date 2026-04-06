from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

TaskStatus = Literal["queued", "running", "done", "error", "cancelled"]


class HealthResponse(BaseModel):
    status: str = "ok"


class ProjectCreate(BaseModel):
    name: str
    type: str
    modules: list[str] = Field(default_factory=list)
    settings: dict[str, Any] = Field(default_factory=dict)


class ProjectUpdate(BaseModel):
    name: str | None = None
    type: str | None = None
    modules: list[str] | None = None
    settings: dict[str, Any] | None = None


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    type: str
    modules: list[str] = Field(default_factory=list)
    settings: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    last_used_at: datetime


class QueueAddRequest(BaseModel):
    type: str
    params: dict[str, Any] = Field(default_factory=dict)


class ParamsRequest(BaseModel):
    params: dict[str, Any] = Field(default_factory=dict)


class TaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    type: str
    status: TaskStatus
    params: dict[str, Any] = Field(default_factory=dict)
    result: dict[str, Any] = Field(default_factory=dict)
    progress: int
    eta_seconds: int
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None


class PipelineParseRequest(BaseModel):
    scenario: str


class PipelineParseResponse(BaseModel):
    scenes: list[dict[str, Any]]


class SaveRequest(BaseModel):
    ids: list[str] | str
    folder: str | None = None


class FolderSetRequest(BaseModel):
    folder: str


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
