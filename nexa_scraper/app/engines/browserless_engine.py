from __future__ import annotations

import time
from typing import Dict

import httpx

from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError


class BrowserlessEngine(BaseExtractionEngine):
    """Optional managed Browserless /content REST integration."""

    name = "browserless"
    supports_js = True

    def __init__(self, endpoint_url: str = "", token: str = "") -> None:
        self.endpoint_url = endpoint_url.rstrip("/")
        self.token = token.strip()

    async def fetch(self, url: str, timeout_s: float = 30.0) -> EngineResult:
        if not self.endpoint_url:
            raise EngineUnavailableError("BROWSERLESS_URL is not configured")

        content_url = f"{self.endpoint_url}/content"
        params = {"token": self.token} if self.token else {}
        t0 = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                resp = await client.post(content_url, params=params, json={"url": url})
        except httpx.HTTPError as exc:
            raise TransientEngineError(f"browserless request failed: {exc}") from exc

        elapsed = (time.perf_counter() - t0) * 1000.0
        if resp.status_code >= 500:
            raise TransientEngineError(f"browserless 5xx: {resp.status_code}")

        return EngineResult(
            engine_name=self.name,
            url=url,
            status_code=resp.status_code,
            html=resp.text,
            headers=dict(resp.headers),
            rendered_js=True,
            elapsed_ms=round(elapsed, 2),
        )

    async def health_check(self) -> Dict[str, object]:
        configured = bool(self.endpoint_url)
        return {
            "engine": self.name,
            "healthy": configured,
            "supports_js": self.supports_js,
            "detail": "configured" if configured else "optional: set BROWSERLESS_URL to enable",
        }
