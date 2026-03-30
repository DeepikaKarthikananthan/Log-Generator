from __future__ import annotations

import json
import threading
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from ..models import LogEntry, LogType


ROOT_DIR = Path(__file__).resolve().parents[2]
HISTORY_DIR = ROOT_DIR / "exports" / "history"
HISTORY_DIR.mkdir(parents=True, exist_ok=True)


class GenerationStorage:
    """
    Simple production-friendly storage:
    - In-memory cache for fast access
    - File persistence in exports/history/{generation_id}.json
    """

    def __init__(self, max_history: int = 50) -> None:
        self.max_history = max_history
        self._lock = threading.Lock()
        self._cache: Dict[str, List[LogEntry]] = {}
        self._order: List[str] = []

    def save(self, generation_id: str, logs: List[LogEntry]) -> None:
        payload = [log.model_dump(mode="json") for log in logs]
        with self._lock:
            self._cache[generation_id] = logs
            if generation_id in self._order:
                self._order.remove(generation_id)
            self._order.insert(0, generation_id)
            self._order = self._order[: self.max_history]

        # Persist outside lock (file I/O can be slow)
        path = HISTORY_DIR / f"{generation_id}.json"
        path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

        # Best-effort cleanup of old persisted files.
        self._cleanup_files()

    def _cleanup_files(self) -> None:
        with self._lock:
            keep = set(self._order)
        for f in HISTORY_DIR.glob("*.json"):
            if f.stem not in keep:
                try:
                    f.unlink()
                except Exception:
                    pass

    def load(self, generation_id: str) -> Optional[List[LogEntry]]:
        with self._lock:
            if generation_id in self._cache:
                return self._cache[generation_id]

        path = HISTORY_DIR / f"{generation_id}.json"
        if not path.exists():
            return None

        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            logs = [LogEntry.model_validate(x) for x in raw]
        except Exception:
            return None

        with self._lock:
            self._cache[generation_id] = logs
            if generation_id in self._order:
                self._order.remove(generation_id)
            self._order.insert(0, generation_id)
            self._order = self._order[: self.max_history]

        return logs

    def list_recent_ids(self, limit: int = 10) -> List[str]:
        with self._lock:
            return list(self._order[:limit])

    def compute_analytics(self) -> Dict[str, Any]:
        """
        Compute analytics over cached recent generations.
        For large datasets, a DB would be preferred, but this meets the project requirements.
        """
        # Prefer cache-first to avoid loading many files.
        with self._lock:
            generation_ids = list(self._order)

        all_logs: List[LogEntry] = []
        for gid in generation_ids:
            logs = self.load(gid)
            if logs:
                all_logs.extend(logs)

        total = len(all_logs)
        log_type_distribution: Dict[str, int] = {}
        threat_level_distribution: Dict[str, int] = {}

        for log in all_logs:
            log_type_distribution[log.log_type] = log_type_distribution.get(log.log_type, 0) + 1
            threat_level_distribution[log.severity] = threat_level_distribution.get(log.severity, 0) + 1

        return {
            "total_logs": total,
            "log_type_distribution": log_type_distribution,
            "threat_level_distribution": threat_level_distribution,
            "recent_generation_ids": self.list_recent_ids(limit=10),
        }


storage = GenerationStorage()

