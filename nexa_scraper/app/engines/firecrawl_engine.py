from __future__ import annotations

import time
from typing import Dict

import httpx

from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError


class FirecrawlEngine(BaseExtractionEngine):
    """Optional supported Firecrawl extraction API adapter."""

    name = "firecrawl"
    supports_js = True

    def __init__(self, api_url: str = "https://api.firecrawl.dev/v1/scrape", api_key: str = "") -> None:
        self.api_url = api_url.strip()
        self.api_key = api_key.strip()

    def _is_self_hosted(self) -> bool:
        low = self.api_url.lower()
        return bool(low) and ("api.firecrawl.dev" not in low)

    def _is_configured(self) -> bool:
        return bool(self.api_key) or self._is_self_hosted()

    async def fetch(self, url: str, timeout_s: float = 35.0) -> EngineResult:
        if not self._is_configured():
            raise EngineUnavailableError("FIRECRAWL_API_KEY (or self-hosted FIRECRAWL_API_URL) is not configured")

        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        t0 = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                resp = await client.post(
                    self.api_url,
                    headers=headers,
                    json={"url": url, "formats": ["html"]},
                )
        except httpx.HTTPError as exc:
            raise TransientEngineError(f"firecrawl request failed: {exc}") from exc

        elapsed = (time.perf_counter() - t0) * 1000.0
        if resp.status_code >= 500:
            raise TransientEngineError(f"firecrawl 5xx: {resp.status_code}")

        html = ""
        if resp.status_code == 200:
            body = resp.json()
            html = (body.get("data") or {}).get("html", "")

        return EngineResult(
            engine_name=self.name,
            url=url,
            status_code=resp.status_code,
            html=html,
            headers=dict(resp.headers),
            rendered_js=True,
            elapsed_ms=round(elapsed, 2),
        )

    async def health_check(self) -> Dict[str, object]:
        configured = self._is_configured()
        mode = "self-hosted" if self._is_self_hosted() else ("cloud API key configured" if self.api_key else "set FIRECRAWL_API_KEY or self-hosted FIRECRAWL_API_URL in .env")
        return {
            "engine": self.name,
            "healthy": configured,
            "supports_js": self.supports_js,
            "detail": mode,
        }
