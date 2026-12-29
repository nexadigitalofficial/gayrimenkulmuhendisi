from __future__ import annotations

import time
from typing import Dict

import httpx

from app.engines.base import BaseExtractionEngine, EngineResult, TransientEngineError


class HttpxEngine(BaseExtractionEngine):
    """Primary lightweight async HTTP extraction engine."""

    name = "httpx"
    supports_js = False

    def __init__(self, user_agent: str = "NEXA-Scraper-V2/2.0", transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.user_agent = user_agent
        self._transport = transport

    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        t0 = time.perf_counter()
        try:
            async with httpx.AsyncClient(
                timeout=timeout_s,
                follow_redirects=True,
                transport=self._transport,
            ) as client:
                resp = await client.get(url, headers={"User-Agent": self.user_agent})
        except httpx.HTTPError as exc:
            raise TransientEngineError(f"httpx transport error: {exc}") from exc

        elapsed = (time.perf_counter() - t0) * 1000.0
        if resp.status_code >= 500:
            raise TransientEngineError(f"Upstream 5xx status: {resp.status_code}")

        return EngineResult(
            engine_name=self.name,
            url=str(resp.url),
            status_code=resp.status_code,
            html=resp.text,
            headers=dict(resp.headers),
            rendered_js=False,
            elapsed_ms=round(elapsed, 2),
        )

    async def health_check(self) -> Dict[str, object]:
        return {"engine": self.name, "healthy": True, "supports_js": self.supports_js, "version": httpx.__version__}
