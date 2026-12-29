from __future__ import annotations

import asyncio
import importlib
import time
from typing import Dict

from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError


class SeleniumEngine(BaseExtractionEngine):
    """Standard Selenium WebDriver engine (no covert anti-bot evasion)."""

    name = "selenium"
    supports_js = True

    def __init__(self, headless: bool = True, user_agent: str = "NEXA-Scraper-V2/2.0") -> None:
        self.headless = headless
        self.user_agent = user_agent

    @staticmethod
    def _is_installed() -> bool:
        try:
            importlib.import_module("selenium")
            return True
        except Exception:
            return False

    def _fetch_sync(self, url: str, timeout_s: float) -> EngineResult:
        if not self._is_installed():
            raise EngineUnavailableError("selenium is not installed")

        from selenium import webdriver  # type: ignore
        from selenium.webdriver.chrome.options import Options  # type: ignore

        opts = Options()
        if self.headless:
            opts.add_argument("--headless=new")
        opts.add_argument("--no-sandbox")
        opts.add_argument("--disable-dev-shm-usage")
        opts.add_argument(f"--user-agent={self.user_agent}")

        t0 = time.perf_counter()
        driver = None
        try:
            driver = webdriver.Chrome(options=opts)
            driver.set_page_load_timeout(int(timeout_s))
            driver.get(url)
            html = driver.page_source or ""
            final_url = driver.current_url or url
        except Exception as exc:
            raise TransientEngineError(f"selenium error: {exc}") from exc
        finally:
            if driver is not None:
                try:
                    driver.quit()
                except Exception:
                    pass

        elapsed = (time.perf_counter() - t0) * 1000.0
        return EngineResult(
            engine_name=self.name,
            url=final_url,
            status_code=200,
            html=html,
            headers={},
            rendered_js=True,
            elapsed_ms=round(elapsed, 2),
        )

    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        return await asyncio.to_thread(self._fetch_sync, url, timeout_s)

    async def health_check(self) -> Dict[str, object]:
        installed = self._is_installed()
        return {
            "engine": self.name,
            "healthy": installed,
            "supports_js": self.supports_js,
            "detail": "ready" if installed else "selenium not installed",
        }
