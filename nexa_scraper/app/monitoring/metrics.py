from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any

from prometheus_client import CollectorRegistry, Counter, Gauge, Histogram, generate_latest


class JsonLogFormatter(logging.Formatter):
    """Structured JSON log formatter for production observability."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        extra = getattr(record, "extra_fields", None)
        if isinstance(extra, dict):
            payload.update(extra)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configure_json_logging(level: int = logging.INFO) -> logging.Logger:
    logger = logging.getLogger("nexa_scraper")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonLogFormatter())
        logger.addHandler(handler)
    logger.setLevel(level)
    return logger


class ScraperMetrics:
    """Dedicated Prometheus registry for NEXA Scraper V2."""

    def __init__(self) -> None:
        self.registry = CollectorRegistry()
        self.requests_total = Counter(
            "nexa_scraper_requests_total",
            "Total extraction attempts by engine and outcome",
            ["engine", "outcome"],
            registry=self.registry,
        )
        self.captcha_events_total = Counter(
            "nexa_scraper_captcha_events_total",
            "Total CAPTCHA / access challenges detected by type",
            ["challenge_type", "domain"],
            registry=self.registry,
        )
        self.profiles_extracted_total = Counter(
            "nexa_scraper_profiles_extracted_total",
            "Total validated public profiles persisted",
            ["domain"],
            registry=self.registry,
        )
        self.duplicates_skipped_total = Counter(
            "nexa_scraper_duplicates_skipped_total",
            "Total duplicate profiles skipped",
            ["domain"],
            registry=self.registry,
        )
        self.engine_latency_seconds = Histogram(
            "nexa_scraper_engine_latency_seconds",
            "Extraction latency per engine",
            ["engine"],
            registry=self.registry,
        )
        self.paused_jobs_gauge = Gauge(
            "nexa_scraper_paused_jobs",
            "Current number of jobs paused awaiting authorized human verification",
            registry=self.registry,
        )

    def render_prometheus(self) -> bytes:
        return generate_latest(self.registry)


METRICS = ScraperMetrics()
LOGGER = configure_json_logging()
