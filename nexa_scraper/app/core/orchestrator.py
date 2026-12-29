from __future__ import annotations

import asyncio
import urllib.parse
import uuid
from typing import Any, Dict, List, Optional

from app.captcha.classifier import ChallengeAction, ChallengeClassifier
from app.captcha.detector import CaptchaDetector
from app.captcha.human_verification import HumanVerificationCoordinator, VerificationStatus
from app.compliance.access_policy import AccessPolicy
from app.compliance.audit import AuditTrail
from app.compliance.rate_limiter import SourceRateLimiter
from app.compliance.robots_policy import RobotsPolicy
from app.core.circuit_breaker import CircuitBreaker
from app.core.config import Settings
from app.core.fallback import AllEnginesFailedError, FallbackExecutor
from app.core.retry import RetryBudget, RetryPolicy
from app.database.repository import ScraperRepository
from app.engines.base import BaseExtractionEngine
from app.engines.browserless_engine import BrowserlessEngine
from app.engines.firecrawl_engine import FirecrawlEngine
from app.engines.httpx_engine import HttpxEngine
from app.engines.network_listener import extract_records_from_json_payloads
from app.engines.playwright_engine import PlaywrightEngine
from app.engines.scrapy_engine import ScrapyEngine
from app.engines.selenium_engine import SeleniumEngine
from app.extraction.normalizer import ProfileNormalizer
from app.extraction.parser import ProfileParser
from app.extraction.validator import ProfileValidator
from app.monitoring.metrics import LOGGER, METRICS


class ScraperOrchestrator:
    """
    Coordinates compliance checks, rate limiting, multi-engine fallback, CAPTCHA pause/resume,
    persistent checkpoints, extraction/normalization/validation, and graceful shutdown.
    """

    def __init__(
        self,
        settings: Settings,
        repository: Optional[ScraperRepository] = None,
        engines: Optional[Dict[str, BaseExtractionEngine]] = None,
        robots_policy: Optional[RobotsPolicy] = None,
        rate_limiter: Optional[SourceRateLimiter] = None,
    ) -> None:
        self.settings = settings
        self.repo = repository or ScraperRepository(settings.database_url)
        self.engines: Dict[str, BaseExtractionEngine] = engines or {
            "httpx": HttpxEngine(user_agent=settings.user_agent),
            "scrapy": ScrapyEngine(user_agent=settings.user_agent),
            "playwright": PlaywrightEngine(user_agent=settings.user_agent),
            "selenium": SeleniumEngine(user_agent=settings.user_agent),
            "browserless": BrowserlessEngine(
                endpoint_url=settings.browserless_url, token=settings.browserless_token
            ),
            "firecrawl": FirecrawlEngine(
                api_url=settings.firecrawl_api_url, api_key=settings.firecrawl_api_key
            ),
        }
        self.breakers: Dict[str, CircuitBreaker] = {
            name: CircuitBreaker(
                name=name,
                failure_threshold=settings.cb_failure_threshold,
                recovery_timeout_s=settings.cb_recovery_timeout_s,
            )
            for name in self.engines
        }
        self.detector = CaptchaDetector()
        self.classifier = ChallengeClassifier()
        self.human_verification = HumanVerificationCoordinator()
        self.access_policy = AccessPolicy(
            allowed_domains=settings.allowed_domains,
            blocked_domains=settings.blocked_domains,
        )
        self.robots_policy = robots_policy or RobotsPolicy(
            user_agent=settings.user_agent, respect_robots=settings.respect_robots_txt
        )
        self.rate_limiter = rate_limiter or SourceRateLimiter(
            default_rule=settings.default_rate_limit,
            source_rules=settings.source_rate_limits,
        )
        self.audit = AuditTrail(repository=self.repo)
        self.parser = ProfileParser()
        self.normalizer = ProfileNormalizer()
        self.validator = ProfileValidator()

        self.fallback = FallbackExecutor(
            engines=self.engines,
            priority=settings.engine_priority,
            breakers=self.breakers,
            retry_policy=RetryPolicy(
                max_attempts=settings.max_retries,
                base_delay_s=settings.retry_base_delay_s,
                max_delay_s=settings.retry_max_delay_s,
            ),
            detector=self.detector,
            classifier=self.classifier,
        )
        self._shutdown_event = asyncio.Event()

    @property
    def is_shutting_down(self) -> bool:
        return self._shutdown_event.is_set()

    async def shutdown(self) -> None:
        """Gracefully stop accepting new work and release engine & DB connections."""
        self._shutdown_event.set()
        for eng in self.engines.values():
            await eng.close()
        LOGGER.info("NEXA Scraper V2 graceful shutdown completed")

    async def engines_health(self) -> List[Dict[str, Any]]:
        results: List[Dict[str, Any]] = []
        for name, eng in self.engines.items():
            hc = await eng.health_check()
            hc["circuit_breaker"] = self.breakers[name].snapshot()
            results.append(hc)
        return results

    def _process_and_persist_html(
        self,
        job_id: str,
        url: str,
        domain: str,
        html: str,
        engine_name: str,
        captured_json: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        raw_records = self.parser.parse(html, base_url=url)
        if captured_json:
            raw_records.extend(extract_records_from_json_payloads(captured_json, base_url=url))
        normalized = [self.normalizer.normalize(r, source_domain=domain) for r in raw_records]
        valid, rejected = self.validator.validate_batch(normalized)
        inserted, duplicates = self.repo.save_profiles(job_id, valid)

        if inserted:
            METRICS.profiles_extracted_total.labels(domain=domain).inc(inserted)
        if duplicates:
            METRICS.duplicates_skipped_total.labels(domain=domain).inc(duplicates)

        job = self.repo.update_job(
            job_id,
            status="completed",
            selected_engine=engine_name,
            checkpoint={"stage": "completed", "valid": len(valid), "rejected": len(rejected)},
            profiles_count=inserted,
            duplicates_count=duplicates,
        )
        self.audit.record(
            event_type="extraction_completed",
            job_id=job_id,
            url=url,
            engine=engine_name,
            outcome="completed",
            details={"inserted": inserted, "duplicates": duplicates, "rejected": len(rejected)},
        )
        return {
            "job": job,
            "inserted": inserted,
            "duplicates": duplicates,
            "rejected": len(rejected),
            "profiles": valid,
        }

    async def run_job(
        self,
        url: str,
        require_js: bool = False,
        preferred_order: Optional[List[str]] = None,
        job_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        jid = job_id or uuid.uuid4().hex[:12]
        decision = self.access_policy.evaluate(url)
        domain = decision.domain or urllib.parse.urlsplit(url).netloc.lower()

        if self.is_shutting_down:
            self.repo.create_job(jid, url, domain, status="shutdown_paused")
            self.repo.update_job(jid, checkpoint={"stage": "shutdown_before_start", "url": url})
            self.audit.record("graceful_shutdown_defer", jid, url, outcome="shutdown_paused")
            return {"job": self.repo.get_job(jid), "status": "shutdown_paused"}

        self.repo.create_job(jid, url, domain, status="running")

        # 1. Domain access policy
        if not decision.allowed:
            self.repo.update_job(jid, status="blocked_policy", error_message=decision.reason)
            self.audit.record("access_policy_block", jid, url, outcome=decision.reason)
            return {"job": self.repo.get_job(jid), "status": "blocked_policy", "reason": decision.reason}

        # 2. robots.txt compliance
        robots_ok, robots_reason = await self.robots_policy.is_allowed(url)
        if not robots_ok:
            self.repo.update_job(jid, status="blocked_robots", error_message=robots_reason)
            self.audit.record("robots_block", jid, url, outcome=robots_reason)
            return {"job": self.repo.get_job(jid), "status": "blocked_robots", "reason": robots_reason}

        # 3. Source-specific rate limiting
        await self.rate_limiter.acquire(url)

        # 4. Save pre-fetch checkpoint
        self.repo.update_job(
            jid,
            checkpoint={"stage": "fetching", "url": url, "require_js": require_js},
        )

        # 5. Execute multi-engine resilient fetch (NO bypass on CAPTCHA/access denial)
        budget = RetryBudget(self.settings.retry_budget_per_job)
        try:
            outcome = await self.fallback.fetch_with_fallback(
                url=url,
                timeout_s=self.settings.request_timeout_s,
                require_js=require_js,
                budget=budget,
                preferred_order=preferred_order,
            )
        except AllEnginesFailedError as exc:
            self.repo.update_job(
                jid,
                status="failed",
                error_message=str(exc),
                checkpoint={"stage": "failed", "url": url},
            )
            self.audit.record("job_failed", jid, url, outcome="all_engines_failed", details={"error": str(exc)})
            return {"job": self.repo.get_job(jid), "status": "failed", "error": str(exc)}

        # 6. Check CAPTCHA / access control outcome
        if outcome.classification.action == ChallengeAction.PAUSE_FOR_HUMAN_VERIFICATION:
            ticket_id = f"chk-{uuid.uuid4().hex[:10]}"
            ticket = self.human_verification.create_ticket(
                ticket_id=ticket_id,
                job_id=jid,
                url=url,
                challenge_type=outcome.detection.challenge_type.value,
            )
            self.repo.record_captcha_event(
                ticket_id=ticket_id,
                job_id=jid,
                domain=domain,
                url=url,
                engine=outcome.engine_name,
                challenge_type=outcome.detection.challenge_type.value,
                signals=outcome.detection.signals,
                outcome="paused_pending_verification",
            )
            self.repo.update_job(
                jid,
                status="paused_human_verification",
                selected_engine=outcome.engine_name,
                checkpoint={"stage": "awaiting_human_verification", "ticket_id": ticket_id, "url": url},
                error_message=outcome.classification.reason,
            )
            METRICS.captcha_events_total.labels(
                challenge_type=outcome.detection.challenge_type.value, domain=domain
            ).inc()
            METRICS.paused_jobs_gauge.inc()
            self.audit.record(
                "captcha_paused",
                jid,
                url,
                engine=outcome.engine_name,
                outcome="paused_human_verification",
                details={"ticket_id": ticket_id, "signals": outcome.detection.signals},
            )
            return {
                "job": self.repo.get_job(jid),
                "status": "paused_human_verification",
                "ticket": ticket.__dict__,
            }

        if outcome.classification.action == ChallengeAction.STOP_ACCESS_DENIED:
            ticket_id = f"acc-{uuid.uuid4().hex[:10]}"
            self.repo.record_captcha_event(
                ticket_id=ticket_id,
                job_id=jid,
                domain=domain,
                url=url,
                engine=outcome.engine_name,
                challenge_type=outcome.detection.challenge_type.value,
                signals=outcome.detection.signals,
                outcome="stopped_access_denied",
            )
            self.repo.update_job(
                jid,
                status="access_denied",
                selected_engine=outcome.engine_name,
                error_message=outcome.classification.reason,
                checkpoint={"stage": "access_denied", "url": url},
            )
            METRICS.captcha_events_total.labels(
                challenge_type=outcome.detection.challenge_type.value, domain=domain
            ).inc()
            self.audit.record("access_denied", jid, url, engine=outcome.engine_name, outcome="stopped_access_denied")
            return {"job": self.repo.get_job(jid), "status": "access_denied", "reason": outcome.classification.reason}

        # 7. Shutdown check before persisting
        if self.is_shutting_down:
            self.repo.update_job(
                jid,
                status="shutdown_paused",
                selected_engine=outcome.engine_name,
                checkpoint={"stage": "fetched_pending_parse", "url": url},
            )
            return {"job": self.repo.get_job(jid), "status": "shutdown_paused"}

        # 8. Extract, normalize, validate, deduplicate, and persist
        assert outcome.result is not None
        return self._process_and_persist_html(
            jid,
            url,
            domain,
            outcome.result.html,
            outcome.engine_name,
            captured_json=outcome.result.captured_json,
        )

    async def resume_after_verification(
        self,
        ticket_id: str,
        verified_by: str,
        notes: str = "",
        supplied_html: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Resume a paused job ONLY after authorized human verification."""
        ticket = self.human_verification.approve(
            ticket_id=ticket_id,
            verified_by=verified_by,
            notes=notes,
            supplied_html=supplied_html,
        )
        self.repo.resolve_captcha_event(ticket_id, outcome="verified_resumed", verified_by=verified_by)
        METRICS.paused_jobs_gauge.dec()
        self.audit.record(
            "human_verification_approved",
            ticket.job_id,
            ticket.url,
            outcome="verified_resumed",
            details={"ticket_id": ticket_id, "verified_by": verified_by},
        )

        job = self.repo.get_job(ticket.job_id)
        if not job:
            raise KeyError(f"Job not found: {ticket.job_id}")

        if supplied_html:
            return self._process_and_persist_html(
                ticket.job_id, ticket.url, job["domain"], supplied_html, engine_name="human_verified"
            )

        # Re-attempt fetch with authorized session
        return await self.run_job(url=ticket.url, job_id=ticket.job_id)
