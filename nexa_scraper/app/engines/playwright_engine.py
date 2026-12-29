from __future__ import annotations

import importlib
import time
from typing import Dict

from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError
from app.engines.network_listener import DynamicNetworkListener


class PlaywrightEngine(BaseExtractionEngine):
    """Standard async Playwright Chromium engine for JavaScript-rendered pages (no covert stealth)."""

    name = "playwright"
    supports_js = True

    def __init__(self, headless: bool = True, user_agent: str = "NEXA-Scraper-V2/2.0") -> None:
        self.headless = headless
        self.user_agent = user_agent

    @staticmethod
    def _is_installed() -> bool:
        try:
            importlib.import_module("playwright.async_api")
            return True
        except Exception:
            return False

    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        if not self._is_installed():
            raise EngineUnavailableError("playwright is not installed")

        from playwright.async_api import async_playwright  # type: ignore

        listener = DynamicNetworkListener()
        t0 = time.perf_counter()
        try:
            async with async_playwright() as p:
                browser = await p.chromium.launch(headless=self.headless)
                try:
                    context = await browser.new_context(
                        user_agent=self.user_agent,
                        viewport={"width": 1366, "height": 900},
                    )
                    page = await context.new_page()
                    listener.attach(page)
                    resp = await page.goto(url, wait_until="networkidle", timeout=int(timeout_s * 1000))
                    status = resp.status if resp else 200
                    headers = dict(resp.headers) if resp else {}
                    html = await page.content()
                    final_url = page.url
                finally:
                    await browser.close()
        except Exception as exc:
            raise TransientEngineError(f"playwright error: {exc}") from exc

        elapsed = (time.perf_counter() - t0) * 1000.0
        if status >= 500:
            raise TransientEngineError(f"Upstream 5xx via playwright: {status}")

        return EngineResult(
            engine_name=self.name,
            url=final_url,
            status_code=status,
            html=html,
            headers=headers,
            rendered_js=True,
            elapsed_ms=round(elapsed, 2),
            captured_json=listener.as_dicts(),
        )

    async def health_check(self) -> Dict[str, object]:
        installed = self._is_installed()
        return {
            "engine": self.name,
            "healthy": installed,
            "supports_js": self.supports_js,
            "detail": "ready" if installed else "playwright not installed",
        }
