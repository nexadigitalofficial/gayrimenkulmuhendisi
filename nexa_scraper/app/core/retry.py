from __future__ import annotations

import asyncio
import random
from dataclasses import dataclass
from typing import Awaitable, Callable, TypeVar

T = TypeVar("T")


class RetryExhaustedError(RuntimeError):
    """Raised when an operation exhausts its retry attempts or retry budget."""


@dataclass
class RetryPolicy:
    max_attempts: int = 3
    base_delay_s: float = 0.5
    max_delay_s: float = 15.0
    jitter_s: float = 0.15


class RetryBudget:
    """Tracks remaining retries across a job so cascading failures cannot storm upstream."""

    def __init__(self, max_retries: int = 10) -> None:
        self.max_retries = max(0, int(max_retries))
        self.used = 0

    @property
    def remaining(self) -> int:
        return max(0, self.max_retries - self.used)

    def consume(self) -> bool:
        if self.used >= self.max_retries:
            return False
        self.used += 1
        return True


def compute_backoff(attempt: int, policy: RetryPolicy) -> float:
    exp = min(policy.max_delay_s, policy.base_delay_s * (2 ** max(0, attempt - 1)))
    jitter = random.uniform(0.0, policy.jitter_s) if policy.jitter_s > 0 else 0.0
    return exp + jitter


async def execute_with_retry(
    fn: Callable[[], Awaitable[T]],
    policy: RetryPolicy,
    budget: RetryBudget | None = None,
    should_retry: Callable[[Exception], bool] | None = None,
    sleep_fn: Callable[[float], Awaitable[None]] = asyncio.sleep,
) -> T:
    """Run an async callable with exponential backoff and retry-budget enforcement."""
    last_exc: Exception | None = None
    for attempt in range(1, max(1, policy.max_attempts) + 1):
        try:
            return await fn()
        except Exception as exc:
            last_exc = exc
            retryable = True if should_retry is None else should_retry(exc)
            if not retryable:
                raise
            if attempt >= policy.max_attempts:
                break
            if budget is not None and not budget.consume():
                raise RetryExhaustedError(
                    f"Retry budget exhausted ({budget.used}/{budget.max_retries}): {exc}"
                ) from exc
            delay = compute_backoff(attempt, policy)
            if delay > 0:
                await sleep_fn(delay)

    raise RetryExhaustedError(
        f"Operation failed after {policy.max_attempts} attempts: {last_exc}"
    ) from last_exc
