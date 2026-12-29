from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


class AuditTrail:
    """Records compliance, access-policy, challenge, and human-verification audit events."""

    def __init__(self, repository: Any = None) -> None:
        self._repository = repository
        self._events: List[Dict[str, Any]] = []

    def record(
        self,
        event_type: str,
        job_id: Optional[str] = None,
        url: str = "",
        engine: str = "",
        outcome: str = "",
        details: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        entry = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "event_type": event_type,
            "job_id": job_id,
            "url": url,
            "engine": engine,
            "outcome": outcome,
            "details": details or {},
        }
        self._events.append(entry)
        if self._repository is not None:
            self._repository.save_audit_log(entry)
        return entry

    def recent(self, limit: int = 100) -> List[Dict[str, Any]]:
        return list(reversed(self._events[-limit:]))
