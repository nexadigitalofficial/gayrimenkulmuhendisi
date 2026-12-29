from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from typing import Dict

import httpx
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.captcha.detector import CaptchaDetector, ChallengeType
from app.compliance.rate_limiter import RateLimitExceededError, SourceRateLimiter
from app.compliance.robots_policy import RobotsPolicy
from app.core.circuit_breaker import CircuitState
from app.core.config import RateLimitRule, Settings
from app.core.orchestrator import ScraperOrchestrator
from app.core.retry import RetryBudget, RetryExhaustedError, RetryPolicy, execute_with_retry
from app.database.repository import ScraperRepository
from app.engines.base import BaseExtractionEngine, EngineResult, TransientEngineError
from app.engines.httpx_engine import HttpxEngine
from main import create_app

SAMPLE_DIRECTORY_HTML = """
<html><body>
  <div class="consultant">
    <h3 class="name">  Yiğit   Narin  </h3>
    <p class="title">Senior Real Estate Advisor</p>
    <img src="/img/yigit.jpg" />
    <a class="profile-link" href="/?userId=yigit123">Profile</a>
    <a href="tel:05324514008" data-phone="0 (532) 451 40 08">Call</a>
    <a href="mailto:YIGIT@EXAMPLE.COM">Email</a>
    <span class="office-location">Çankaya, Ankara</span>
  </div>
  <div class="consultant">
    <h3 class="name">Selin Kaya</h3>
    <p class="title">Broker</p>
    <a class="profile-link" href="/?userId=selin456">Profile</a>
    <a href="mailto:selin@example.com">Email</a>
  </div>
</body></html>
"""

JS_RENDERED_HTML = """
<html><body>
  <article class="profile">
    <h2 itemprop="name">Can Demir</h2>
    <p itemprop="jobTitle">Commercial Director</p>
    <a itemprop="url" href="/agents/can-demir">View</a>
    <a href="mailto:can@example.com">Mail</a>
  </article>
</body></html>
"""


class StubEngine(BaseExtractionEngine):
    def __init__(self, name: str, supports_js: bool, handler):
        self.name = name
        self.supports_js = supports_js
        self._handler = handler
        self.calls = 0
        self.closed = False

    async def fetch(self, url: str, timeout_s: float = 25.0) -> EngineResult:
        self.calls += 1
        return await self._handler(url)

    async def health_check(self) -> Dict[str, object]:
        return {"engine": self.name, "healthy": True, "supports_js": self.supports_js}

    async def close(self) -> None:
        self.closed = True


def _make_orchestrator(tmp_path: Path, engines: Dict[str, BaseExtractionEngine], **overrides) -> ScraperOrchestrator:
    db_url = f"sqlite:///{tmp_path / 'test_v2.db'}"
    cfg = Settings(
        database_url=db_url,
        engine_priority=list(engines.keys()),
        respect_robots_txt=False,
        max_retries=overrides.pop("max_retries", 2),
        retry_base_delay_s=0.001,
        retry_max_delay_s=0.005,
        cb_failure_threshold=overrides.pop("cb_failure_threshold", 2),
        **overrides,
    )
    repo = ScraperRepository(db_url)
    robots = RobotsPolicy(respect_robots=False)
    return ScraperOrchestrator(settings=cfg, repository=repo, engines=engines, robots_policy=robots)


# 1. HTTP extraction success
def test_http_extraction_success(tmp_path: Path):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=SAMPLE_DIRECTORY_HTML, headers={"content-type": "text/html"})

    transport = httpx.MockTransport(handler)
    httpx_eng = HttpxEngine(transport=transport)
    orch = _make_orchestrator(tmp_path, {"httpx": httpx_eng})

    res = asyncio.run(orch.run_job("https://example.com/team"))
    assert res["job"]["status"] == "completed"
    assert res["job"]["selected_engine"] == "httpx"
    assert res["inserted"] == 2
    assert res["duplicates"] == 0
    assert res["profiles"][0]["full_name"] == "Yiğit Narin"
    assert res["profiles"][0]["business_phone"] == "+905324514008"
    assert res["profiles"][0]["business_email"] == "yigit@example.com"


# 2. JavaScript rendering (skips non-JS engine when require_js=True)
def test_javascript_rendering_routing(tmp_path: Path):
    async def http_fn(url: str):
        return EngineResult("httpx", url, 200, "<html><body>Loading...</body></html>", rendered_js=False)

    async def pw_fn(url: str):
        return EngineResult("playwright", url, 200, JS_RENDERED_HTML, rendered_js=True)

    e_http = StubEngine("httpx", False, http_fn)
    e_pw = StubEngine("playwright", True, pw_fn)
    orch = _make_orchestrator(tmp_path, {"httpx": e_http, "playwright": e_pw})

    res = asyncio.run(orch.run_job("https://spa.example.com/team", require_js=True))
    assert res["job"]["status"] == "completed"
    assert res["job"]["selected_engine"] == "playwright"
    assert e_http.calls == 0
    assert e_pw.calls == 1
    assert res["inserted"] == 1
    assert res["profiles"][0]["full_name"] == "Can Demir"


# 3. Engine failure and fallback (technical fault falls back; CAPTCHA NEVER falls back)
def test_engine_failure_and_fallback(tmp_path: Path):
    async def failing_http(url: str):
        raise TransientEngineError("upstream 503 timeout")

    async def ok_pw(url: str):
        return EngineResult("playwright", url, 200, SAMPLE_DIRECTORY_HTML, rendered_js=True)

    e_http = StubEngine("httpx", False, failing_http)
    e_pw = StubEngine("playwright", True, ok_pw)
    orch = _make_orchestrator(tmp_path, {"httpx": e_http, "playwright": e_pw}, max_retries=2)

    res = asyncio.run(orch.run_job("https://example.com/team"))
    assert res["job"]["status"] == "completed"
    assert res["job"]["selected_engine"] == "playwright"
    assert e_http.calls == 2
    assert e_pw.calls == 1


# 4. CAPTCHA detection across all 5 challenge categories + NO fallback on challenge
def test_captcha_detection_and_no_bypass_fallback(tmp_path: Path):
    det = CaptchaDetector()
    assert det.inspect('<script src="https://www.google.com/recaptcha/api.js"></script>').challenge_type == ChallengeType.RECAPTCHA
    assert det.inspect('<div class="h-captcha" data-sitekey="x"></div>').challenge_type == ChallengeType.HCAPTCHA
    assert det.inspect('<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>').challenge_type == ChallengeType.CLOUDFLARE_TURNSTILE
    assert det.inspect("<title>Just a moment...</title>").challenge_type == ChallengeType.MANAGED_CHALLENGE
    assert det.inspect("Forbidden", status_code=403).challenge_type == ChallengeType.ACCESS_DENIED

    async def turnstile_http(url: str):
        return EngineResult("httpx", url, 200, '<div class="cf-turnstile"></div>')

    async def should_not_run(url: str):
        return EngineResult("playwright", url, 200, SAMPLE_DIRECTORY_HTML, rendered_js=True)

    e_http = StubEngine("httpx", False, turnstile_http)
    e_pw = StubEngine("playwright", True, should_not_run)
    orch = _make_orchestrator(tmp_path, {"httpx": e_http, "playwright": e_pw})

    res = asyncio.run(orch.run_job("https://protected.example.com/team"))
    assert res["status"] == "paused_human_verification"
    assert e_pw.calls == 0  # Strictly verifies fallback NEVER circumvents CAPTCHA!


# 5. Human verification pause & authorized resume
def test_human_verification_pause_and_resume(tmp_path: Path):
    async def recaptcha_http(url: str):
        return EngineResult("httpx", url, 200, '<div class="g-recaptcha"></div>')

    orch = _make_orchestrator(tmp_path, {"httpx": StubEngine("httpx", False, recaptcha_http)})
    paused = asyncio.run(orch.run_job("https://gated.example.com/team"))
    assert paused["status"] == "paused_human_verification"
    ticket_id = paused["ticket"]["ticket_id"]

    # Resume ONLY after authorized operator verification
    resumed = asyncio.run(
        orch.resume_after_verification(
            ticket_id=ticket_id,
            verified_by="operator@nexa.local",
            notes="Verified in authorized browser session",
            supplied_html=SAMPLE_DIRECTORY_HTML,
        )
    )
    assert resumed["job"]["status"] == "completed"
    assert resumed["inserted"] == 2
    events = orch.repo.list_captcha_events()
    assert len(events) == 1 and events[0]["resolved"] is True and events[0]["verified_by"] == "operator@nexa.local"


# 6. Source-specific rate limiting
def test_source_rate_limiting():
    now = [100.0]
    limiter = SourceRateLimiter(
        source_rules={"strict.example.com": RateLimitRule(requests_per_minute=60, burst=2)},
        clock=lambda: now[0],
    )
    assert limiter.try_acquire("https://strict.example.com/a") is True
    assert limiter.try_acquire("https://strict.example.com/b") is True
    assert limiter.try_acquire("https://strict.example.com/c") is False

    with pytest.raises(RateLimitExceededError):
        asyncio.run(limiter.acquire("https://strict.example.com/d", max_wait_s=0.05))

    now[0] += 1.5
    assert limiter.try_acquire("https://strict.example.com/e") is True


# 7. Duplicate detection & 8. Database persistence
def test_duplicate_detection_and_database_persistence(tmp_path: Path):
    async def ok_http(url: str):
        return EngineResult("httpx", url, 200, SAMPLE_DIRECTORY_HTML)

    orch = _make_orchestrator(tmp_path, {"httpx": StubEngine("httpx", False, ok_http)})
    r1 = asyncio.run(orch.run_job("https://example.com/team"))
    r2 = asyncio.run(orch.run_job("https://example.com/team"))

    assert r1["inserted"] == 2 and r1["duplicates"] == 0
    assert r2["inserted"] == 0 and r2["duplicates"] == 2

    persisted_profiles = orch.repo.list_profiles()
    assert len(persisted_profiles) == 2
    persisted_jobs = orch.repo.list_jobs()
    assert len(persisted_jobs) == 2
    assert len(orch.repo.list_audit_logs()) >= 2


# 9. Graceful shutdown
def test_graceful_shutdown(tmp_path: Path):
    async def ok_http(url: str):
        return EngineResult("httpx", url, 200, SAMPLE_DIRECTORY_HTML)

    eng = StubEngine("httpx", False, ok_http)
    orch = _make_orchestrator(tmp_path, {"httpx": eng})

    asyncio.run(orch.shutdown())
    assert orch.is_shutting_down is True
    assert eng.closed is True

    deferred = asyncio.run(orch.run_job("https://example.com/team"))
    assert deferred["status"] == "shutdown_paused"
    assert deferred["job"]["checkpoint"]["stage"] == "shutdown_before_start"
    assert eng.calls == 0


# 10. Retry exhaustion & circuit breaker opening
def test_retry_exhaustion_and_circuit_breaker(tmp_path: Path):
    attempts = {"n": 0}

    async def always_fail():
        attempts["n"] += 1
        raise TransientEngineError("boom")

    budget = RetryBudget(max_retries=2)
    with pytest.raises(RetryExhaustedError):
        asyncio.run(
            execute_with_retry(
                always_fail,
                policy=RetryPolicy(max_attempts=5, base_delay_s=0.0, max_delay_s=0.0, jitter_s=0.0),
                budget=budget,
            )
        )
    assert budget.remaining == 0 and attempts["n"] == 3

    async def fail_eng(url: str):
        raise TransientEngineError("down")

    orch = _make_orchestrator(
        tmp_path,
        {"httpx": StubEngine("httpx", False, fail_eng)},
        max_retries=1,
        cb_failure_threshold=2,
    )
    asyncio.run(orch.run_job("https://example.com/1"))
    asyncio.run(orch.run_job("https://example.com/2"))
    assert orch.breakers["httpx"].state == CircuitState.OPEN


# 11. FastAPI control panel, health dashboard, CAPTCHA dashboard & Prometheus /metrics
def test_fastapi_control_panel_and_dashboards(tmp_path: Path):
    async def ok_http(url: str):
        return EngineResult("httpx", url, 200, SAMPLE_DIRECTORY_HTML)

    orch = _make_orchestrator(tmp_path, {"httpx": StubEngine("httpx", False, ok_http)})
    app = create_app(settings=orch.settings, orchestrator=orch)
    client = TestClient(app)

    assert client.get("/health").status_code == 200
    assert client.get("/api/v2/engines/health").status_code == 200
    assert client.get("/api/v2/captcha/events").status_code == 200
    assert client.get("/metrics").status_code == 200
    assert "nexa_scraper_requests_total" in client.get("/metrics").text

    r_job = client.post("/api/v2/jobs", json={"url": "https://example.com/team"})
    assert r_job.status_code == 200
    assert r_job.json()["inserted"] == 2

    dash = client.get("/dashboard")
    assert dash.status_code == 200
    assert "NEXA Scraper V2" in dash.text


# 12. Dynamic JS XHR/fetch network listener & JSON extraction
def test_dynamic_js_network_listener(tmp_path: Path):
    import json as _json
    from app.engines.network_listener import DynamicNetworkListener, extract_records_from_json_payloads

    class _FakeReq:
        def __init__(self, rtype: str):
            self.resource_type = rtype

    class _FakeResp:
        def __init__(self, url: str, status: int, rtype: str, ctype: str, data: dict):
            self.url = url
            self.status = status
            self.request = _FakeReq(rtype)
            self.headers = {"content-type": ctype}
            self._body = _json.dumps(data).encode("utf-8")

        async def body(self):
            return self._body

    listener = DynamicNetworkListener()
    # Valid XHR JSON response should be captured
    asyncio.run(
        listener.handle_response(
            _FakeResp(
                "https://spa.example.com/api/advisors",
                200,
                "fetch",
                "application/json; charset=utf-8",
                {
                    "data": {
                        "advisors": [
                            {
                                "fullName": "Mert Kaya",
                                "jobTitle": "Luxury Advisor",
                                "profileUrl": "/team/mert-kaya",
                                "avatarUrl": "/img/mert.png",
                                "businessEmail": "mert@example.com",
                                "businessPhone": "05321112233",
                            }
                        ]
                    }
                },
            )
        )
    )
    # Telemetry/captcha URL should be ignored
    asyncio.run(
        listener.handle_response(
            _FakeResp("https://www.google.com/recaptcha/api2/reload", 200, "xhr", "application/json", {"token": "x"})
        )
    )
    assert len(listener.captured) == 1

    # End-to-end orchestrator merge from captured_json even when HTML shell is empty!
    async def spa_json_engine(url: str):
        return EngineResult(
            engine_name="playwright",
            url=url,
            status_code=200,
            html="<html><body><div id='root'></div></body></html>",
            rendered_js=True,
            captured_json=listener.as_dicts(),
        )

    orch = _make_orchestrator(tmp_path, {"playwright": StubEngine("playwright", True, spa_json_engine)})
    res = asyncio.run(orch.run_job("https://spa.example.com/team", require_js=True))
    assert res["job"]["status"] == "completed"
    assert res["inserted"] == 1
    assert res["profiles"][0]["full_name"] == "Mert Kaya"
    assert res["profiles"][0]["business_phone"] == "+905321112233"

