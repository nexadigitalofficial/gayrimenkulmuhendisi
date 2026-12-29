from __future__ import annotations

import asyncio
import time
import urllib.parse
from dataclasses import dataclass
from typing import Callable, Dict

from app.core.config import RateLimitRule


class RateLimitExceededError(RuntimeError):
    """Raised when a source-specific rate limit cannot be satisfied without blocking."""


@dataclass
class _TokenBucket:
    capacity: float
    refill_per_sec: float
    tokens: float
    last_refill: float


class SourceRateLimiter:
    """Per-domain token-bucket rate limiter supporting configurable source rules."""

    def __init__(
        self,
        default_rule: RateLimitRule | None = None,
        source_rules: Dict[str, RateLimitRule] | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.default_rule = default_rule or RateLimitRule(requests_per_minute=30, burst=5)
        self.source_rules = {k.lower(): v for k, v in (source_rules or {}).items()}
        self._clock = clock
        self._buckets: Dict[str, _TokenBucket] = {}

    def _rule_for(self, domain: str) -> RateLimitRule:
        d = domain.lower()
        if d in self.source_rules:
            return self.source_rules[d]
        for key, rule in self.source_rules.items():
            if d.endswith("." + key):
                return rule
        return self.default_rule

    def _get_bucket(self, domain: str) -> _TokenBucket:
        d = domain.lower()
        if d not in self._buckets:
            rule = self._rule_for(d)
            now = self._clock()
            self._buckets[d] = _TokenBucket(
                capacity=float(max(1, rule.burst)),
                refill_per_sec=max(0.01, float(rule.requests_per_minute) / 60.0),
                tokens=float(max(1, rule.burst)),
                last_refill=now,
            )
        return self._buckets[d]

    def try_acquire(self, url_or_domain: str) -> bool:
        domain = urllib.parse.urlsplit(url_or_domain).netloc or url_or_domain
        bucket = self._get_bucket(domain)
        now = self._clock()
        elapsed = max(0.0, now - bucket.last_refill)
        bucket.tokens = min(bucket.capacity, bucket.tokens + elapsed * bucket.refill_per_sec)
        bucket.last_refill = now
        if bucket.tokens >= 1.0:
            bucket.tokens -= 1.0
            return True
        return False

    async def acquire(self, url_or_domain: str, max_wait_s: float = 5.0) -> None:
        deadline = self._clock() + max_wait_s
        wall_deadline = time.monotonic() + max(0.05, max_wait_s)
        while not self.try_acquire(url_or_domain):
            if self._clock() >= deadline or time.monotonic() >= wall_deadline:
                raise RateLimitExceededError(f"Rate limit exceeded for {url_or_domain}")
            await asyncio.sleep(0.02)
