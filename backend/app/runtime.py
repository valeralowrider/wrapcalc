from __future__ import annotations

from .config import settings
from .queue_manager import QueueManager

queue_manager = QueueManager(max_concurrent=settings.max_concurrent_tasks)

