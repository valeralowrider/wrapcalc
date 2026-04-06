from __future__ import annotations

import os

from .config import settings

_current_output_folder = os.path.abspath(settings.default_output_folder)


def get_output_folder() -> str:
    return _current_output_folder


def set_output_folder(path: str) -> str:
    global _current_output_folder
    _current_output_folder = os.path.abspath(path)
    os.makedirs(_current_output_folder, exist_ok=True)
    return _current_output_folder

