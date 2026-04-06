from __future__ import annotations

import secrets

from fastapi import APIRouter

from ..config import settings
from ..schemas import LoginRequest, TokenResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest) -> TokenResponse:
    token = secrets.token_urlsafe(32)
    return TokenResponse(
        access_token=f"{payload.username}.{token}",
        expires_in=settings.access_token_expire_minutes * 60,
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh() -> TokenResponse:
    token = secrets.token_urlsafe(32)
    return TokenResponse(
        access_token=f"refresh.{token}",
        expires_in=settings.access_token_expire_minutes * 60,
    )

