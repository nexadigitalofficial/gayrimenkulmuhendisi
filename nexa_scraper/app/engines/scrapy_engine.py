from __future__ import annotations

import asyncio
import importlib
import time
from typing import Dict

from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError


class ScrapyEngine(BaseExtractionEngine):
    """
    Scalable crawling adapter backed by Scrapy's Downloader/Spider primitives when installed.
    Runs cleanly in worker threads without blocking FastAPI's event loop.
    """

    name = "scrapy"
    supports_js = False

    def __init__(self, user_agent: str = "NEXA-Scraper-V2/2.0") -> None:
        self.user_agent = user_agent

    @staticmethod
    def _is_installed() -> bool:
        try:
            importlib.import_module("scrapy")
            return True
        except Exception:
            return False

    def _run_scrapy_sync(self, url: str, timeout_s: float) -> EngineResult:
        if not self._is_installed():
            raise EngineUnavailableError("scrapy is not installed in this environment")

        import scrapy  # type: ignore
        from scrapy.crawler import CrawlerProcess  # type: ignore

        captured: Dict[str, object] = {}

        class _SinglePageSpider(scrapy.Spider):
            name = "nexa_single_page"
            custom_settings = {
                "LOG_ENABLED": False,
                "ROBOTSTXT_OBEY": True,
                "USER_AGENT": self.user_agent,
                "DOWNLOAD_TIMEOUT": int(timeout_s),
                "RETRY_ENABLED": False,
            }

            def start_requests(self):
                yield scrapy.Request(url=url, callback=self.parse, errback=self.on_err, dont_filter=True)

            def parse(self, response):
                captured["status"] = response.status
                captured["html"] = response.text
                captured["url"] = response.url
                captured["headers"] = {
                    k.decode("latin1"): b",".join(v).decode("latin1")
                    for k, v in response.headers.items()
                }

            def on_err(self, failure):
                captured["error"] = str(failure.value)

        t0 = time.perf_counter()
        process = CrawlerProcess(install_root_handler=False)
        process.crawl(_SinglePageSpider)
        process.start(stop_after_crawl=True)
        elapsed = (time.perf_counter() - t0) * 1000.0

        if "error" in captured:
            raise TransientEngineError(f"scrapy error: {captured['error']}")
        if "html" not in captured:
            raise TransientEngineError("scrapy returned no response")

        return EngineResult(
            engine_name=self.name,
            url=str(captured.get("url", url)),
            status_code=int(captured.get("status", 200)),
            html=str(captured["html"]),
            headers=dict(captured.get("headers", {})),
            rendered_js=False,
            elapsed_ms=round(elapsed, 2),
        )

    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        return await asyncio.to_thread(self._run_scrapy_sync, url, timeout_s)

    async def health_check(self) -> Dict[str, object]:
        installed = self._is_installed()
        return {
            "engine": self.name,
            "healthy": installed,
            "supports_js": self.supports_js,
            "detail": "ready" if installed else "scrapy package not installed (install via requirements.txt)",
        }
