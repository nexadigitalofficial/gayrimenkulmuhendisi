from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List


class EngineUnavailableError(RuntimeError):
    """Raised when an engine is not installed, unconfigured, or unhealthy."""


class TransientEngineError(RuntimeError):
    """Raised on network timeouts, 5xx errors, or temporary browser crashes."""


@dataclass
class EngineResult:
    engine_name: str
    url: str
    status_code: int
    html: str
    headers: Dict[str, str] = field(default_factory=dict)
    rendered_js: bool = False
    elapsed_ms: float = 0.0
    captured_json: List[Dict[str, Any]] = field(default_factory=list)


class BaseExtractionEngine(ABC):
    name: str = "base"
    supports_js: bool = False

    @abstractmethod
    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        """Fetch target URL and return raw/rendered HTML + status metadata."""

    @abstractmethod
    async def health_check(self) -> Dict[str, object]:
        """Return engine readiness metadata for the Engine Health Dashboard."""

    async def close(self) -> None:
        return None
