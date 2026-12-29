from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional

from app.captcha.classifier import ChallengeAction, ChallengeClassification, ChallengeClassifier
from app.captcha.detector import CaptchaDetector, ChallengeDetection
from app.core.circuit_breaker import CircuitBreaker
from app.core.retry import RetryBudget, RetryExhaustedError, RetryPolicy, execute_with_retry
from app.engines.base import BaseExtractionEngine, EngineResult, EngineUnavailableError, TransientEngineError
from app.monitoring.metrics import LOGGER, METRICS


class AllEnginesFailedError(RuntimeError):
    """Raised when every eligible engine failed due to technical errors or open circuit breakers."""


@dataclass
class FallbackOutcome:
    engine_name: str
    result: Optional[EngineResult]
    detection: ChallengeDetection
    classification: ChallengeClassification
    attempts: List[Dict[str, object]]


class FallbackExecutor:
    """
    Executes extraction across configured engine priority with per-engine circuit breakers,
    exponential backoff retries, retry budgets, and strict CAPTCHA/access-control boundaries.

    INVARIANT: Engine fallback NEVER runs when a CAPTCHA, managed challenge, or access-denied
    response is detected. Fallback is strictly for technical resilience (timeouts, 5xx,
    uninstalled engines, or JS rendering requirements).
    """

    def __init__(
        self,
        engines: Dict[str, BaseExtractionEngine],
        priority: List[str],
        breakers: Dict[str, CircuitBreaker],
        retry_policy: RetryPolicy,
        detector: CaptchaDetector,
        classifier: ChallengeClassifier,
    ) -> None:
        self.engines = engines
        self.priority = priority
        self.breakers = breakers
        self.retry_policy = retry_policy
        self.detector = detector
        self.classifier = classifier

    async def fetch_with_fallback(
        self,
        url: str,
        timeout_s: float = 25.0,
        require_js: bool = False,
        budget: Optional[RetryBudget] = None,
        preferred_order: Optional[List[str]] = None,
    ) -> FallbackOutcome:
        order = preferred_order or self.priority
        attempts: List[Dict[str, object]] = []

        for eng_name in order:
            engine = self.engines.get(eng_name)
            if engine is None:
                attempts.append({"engine": eng_name, "outcome": "skipped_unknown"})
                continue
            if require_js and not engine.supports_js:
                attempts.append({"engine": eng_name, "outcome": "skipped_no_js"})
                continue

            breaker = self.breakers[eng_name]
            if not breaker.allow_request():
                attempts.append({"engine": eng_name, "outcome": "skipped_circuit_open"})
                continue

            async def _call() -> EngineResult:
                return await engine.fetch(url, timeout_s=timeout_s)

            try:
                res = await execute_with_retry(
                    _call,
                    policy=self.retry_policy,
                    budget=budget,
                    should_retry=lambda e: isinstance(e, TransientEngineError),
                )
            except EngineUnavailableError as exc:
                METRICS.requests_total.labels(engine=eng_name, outcome="unavailable").inc()
                attempts.append({"engine": eng_name, "outcome": "unavailable", "error": str(exc)})
                continue
            except (TransientEngineError, RetryExhaustedError) as exc:
                breaker.record_failure()
                METRICS.requests_total.labels(engine=eng_name, outcome="error").inc()
                attempts.append({"engine": eng_name, "outcome": "failed", "error": str(exc)})
                LOGGER.warning(
                    "Engine technical failure; evaluating fallback",
                    extra={"extra_fields": {"engine": eng_name, "url": url, "error": str(exc)}},
                )
                continue

            METRICS.engine_latency_seconds.labels(engine=eng_name).observe(res.elapsed_ms / 1000.0)
            detection = self.detector.inspect(html=res.html, status_code=res.status_code, headers=res.headers)
            classification = self.classifier.classify(detection)

            if classification.action != ChallengeAction.PROCEED:
                # CRITICAL COMPLIANCE RULE: NEVER fallback to bypass CAPTCHA or access denial!
                METRICS.requests_total.labels(engine=eng_name, outcome=classification.challenge_type.value).inc()
                attempts.append({
                    "engine": eng_name,
                    "outcome": classification.action.value,
                    "challenge_type": classification.challenge_type.value,
                })
                return FallbackOutcome(
                    engine_name=eng_name,
                    result=res,
                    detection=detection,
                    classification=classification,
                    attempts=attempts,
                )

            breaker.record_success()
            METRICS.requests_total.labels(engine=eng_name, outcome="success").inc()
            attempts.append({"engine": eng_name, "outcome": "success", "status_code": res.status_code})
            return FallbackOutcome(
                engine_name=eng_name,
                result=res,
                detection=detection,
                classification=classification,
                attempts=attempts,
            )

        raise AllEnginesFailedError(f"All eligible engines failed for {url}: {attempts}")
