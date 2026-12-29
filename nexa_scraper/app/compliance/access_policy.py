from __future__ import annotations

import urllib.parse
from dataclasses import dataclass
from typing import List


@dataclass
class AccessDecision:
    allowed: bool
    reason: str
    domain: str


class AccessPolicy:
    """Domain allowlist/blocklist and protocol safety policy."""

    def __init__(
        self,
        allowed_domains: List[str] | None = None,
        blocked_domains: List[str] | None = None,
    ) -> None:
        self.allowed_domains = [d.lower().strip() for d in (allowed_domains or []) if d.strip()]
        self.blocked_domains = [d.lower().strip() for d in (blocked_domains or []) if d.strip()]

    def evaluate(self, url: str) -> AccessDecision:
        parts = urllib.parse.urlsplit((url or "").strip())
        if parts.scheme not in ("http", "https") or not parts.netloc:
            return AccessDecision(allowed=False, reason="invalid_url_scheme_or_host", domain="")

        host = parts.netloc.split(":")[0].lower()

        for b in self.blocked_domains:
            if host == b or host.endswith("." + b):
                return AccessDecision(allowed=False, reason=f"domain_blocked:{b}", domain=host)

        if self.allowed_domains:
            matched = any(host == a or host.endswith("." + a) for a in self.allowed_domains)
            if not matched:
                return AccessDecision(allowed=False, reason="domain_not_in_allowlist", domain=host)

        return AccessDecision(allowed=True, reason="allowed", domain=host)
