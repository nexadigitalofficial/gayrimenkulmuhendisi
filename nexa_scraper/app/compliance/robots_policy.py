from __future__ import annotations

import urllib.parse
from urllib.robotparser import RobotFileParser
from typing import Dict, Optional

import httpx


class RobotsPolicy:
    """Enforces robots.txt rules per host with in-memory caching."""

    def __init__(self, user_agent: str = "NEXA-Scraper-V2/2.0", respect_robots: bool = True) -> None:
        self.user_agent = user_agent
        self.respect_robots = respect_robots
        self._cache: Dict[str, Optional[RobotFileParser]] = {}

    def register_rules(self, origin: str, robots_txt_content: str) -> None:
        rp = RobotFileParser()
        rp.parse(robots_txt_content.splitlines())
        self._cache[origin.rstrip("/").lower()] = rp

    async def is_allowed(self, url: str, timeout_s: float = 8.0) -> tuple[bool, str]:
        if not self.respect_robots:
            return True, "robots_disabled"

        parts = urllib.parse.urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}".lower()

        if origin not in self._cache:
            robots_url = f"{origin}/robots.txt"
            try:
                async with httpx.AsyncClient(timeout=timeout_s) as client:
                    resp = await client.get(robots_url, headers={"User-Agent": self.user_agent})
                if resp.status_code == 200:
                    rp = RobotFileParser()
                    rp.parse(resp.text.splitlines())
                    self._cache[origin] = rp
                elif resp.status_code in (401, 403):
                    # Conservative compliance: 403 on robots.txt -> do not force through
                    self._cache[origin] = None
                    return False, f"robots_http_{resp.status_code}"
                else:
                    self._cache[origin] = None
            except Exception:
                self._cache[origin] = None

        rp = self._cache.get(origin)
        if rp is None:
            return True, "robots_unavailable_or_open"
        allowed = rp.can_fetch(self.user_agent, url)
        return allowed, "robots_allowed" if allowed else "robots_disallowed"
