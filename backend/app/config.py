from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(slots=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "ComfyUI Platform API")
    app_env: str = os.getenv("APP_ENV", "development")
    backend_host: str = os.getenv("BACKEND_HOST", "0.0.0.0")
    backend_port: int = int(os.getenv("BACKEND_PORT", "8000"))

    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./platform.db")
    comfyui_url: str = os.getenv("COMFYUI_URL", "http://127.0.0.1:8188")
    comfyui_output_dir: str = os.getenv(
        "COMFYUI_OUTPUT_DIR",
        r"C:\Users\lambo\OneDrive\Документы\10000BAKSOV\Read text\output",
    )
    ollama_url: str = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "qwen2.5:latest")
    hive_api_key: str = os.getenv("HIVE_API_KEY", "")
    hive_access_key_id: str = os.getenv("HIVE_ACCESS_KEY_ID", "Hg6bChKeSdbhcp4X")

    secret_key: str = os.getenv("SECRET_KEY", "change-me")
    access_token_expire_minutes: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    )

    default_output_folder: str = os.getenv("DEFAULT_OUTPUT_FOLDER", "./output")
    max_concurrent_tasks: int = int(os.getenv("MAX_CONCURRENT_TASKS", "3"))
    cors_origins: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    )


settings = Settings()
