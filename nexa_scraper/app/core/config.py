from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, List
from pydantic import BaseModel, Field

try:
    from dotenv import load_dotenv  # type: ignore
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
except Exception:
    pass


class RateLimitRule(BaseModel):
    requests_per_minute: int = 30
    burst: int = 5


class Settings(BaseModel):
    app_name: str = "NEXA Scraper V2"
    environment: str = Field(default_factory=lambda: os.getenv("NEXA_ENV", "development"))
    database_url: str = Field(
        default_factory=lambda: os.getenv("DATABASE_URL", "sqlite:///./nexa_scraper_v2.db")
    )
    redis_url: str = Field(default_factory=lambda: os.getenv("REDIS_URL", "redis://localhost:6379/0"))

    # Configurable engine priority (strictly for technical resilience, never access bypass)
    engine_priority: List[str] = Field(
        default_factory=lambda: [
            e.strip()
            for e in os.getenv(
                "NEXA_ENGINE_PRIORITY",
                "httpx,playwright,selenium,scrapy,browserless,firecrawl",
            ).split(",")
            if e.strip()
        ]
    )

    # Retry & circuit breaker defaults
    max_retries: int = Field(default_factory=lambda: int(os.getenv("NEXA_MAX_RETRIES", "3")))
    retry_base_delay_s: float = Field(default_factory=lambda: float(os.getenv("NEXA_RETRY_BASE_S", "0.5")))
    retry_max_delay_s: float = Field(default_factory=lambda: float(os.getenv("NEXA_RETRY_MAX_S", "15.0")))
    retry_budget_per_job: int = Field(default_factory=lambda: int(os.getenv("NEXA_RETRY_BUDGET", "10")))
    cb_failure_threshold: int = Field(default_factory=lambda: int(os.getenv("NEXA_CB_THRESHOLD", "3")))
    cb_recovery_timeout_s: float = Field(default_factory=lambda: float(os.getenv("NEXA_CB_RECOVERY_S", "30.0")))

    # Compliance defaults
    respect_robots_txt: bool = Field(
        default_factory=lambda: os.getenv("NEXA_RESPECT_ROBOTS", "true").lower() == "true"
    )
    user_agent: str = Field(
        default_factory=lambda: os.getenv("NEXA_USER_AGENT", "NEXA-Scraper-V2/2.0 (+https://yigitnarin.com)")
    )
    default_rate_limit: RateLimitRule = Field(default_factory=RateLimitRule)
    source_rate_limits: Dict[str, RateLimitRule] = Field(default_factory=dict)
    allowed_domains: List[str] = Field(default_factory=list)
    blocked_domains: List[str] = Field(default_factory=list)

    # Optional managed extraction endpoints
    browserless_url: str = Field(default_factory=lambda: os.getenv("BROWSERLESS_URL", ""))
    browserless_token: str = Field(default_factory=lambda: os.getenv("BROWSERLESS_TOKEN", ""))
    firecrawl_api_url: str = Field(
        default_factory=lambda: os.getenv("FIRECRAWL_API_URL", "https://api.firecrawl.dev/v1/scrape")
    )
    firecrawl_api_key: str = Field(default_factory=lambda: os.getenv("FIRECRAWL_API_KEY", ""))

    # HTTP timeouts
    request_timeout_s: float = Field(default_factory=lambda: float(os.getenv("NEXA_TIMEOUT_S", "25.0")))


def get_settings() -> Settings:
    return Settings()
