from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from app.captcha.detector import ChallengeDetection, ChallengeType


class ChallengeAction(str, Enum):
    PROCEED = "proceed"
    PAUSE_FOR_HUMAN_VERIFICATION = "pause_for_human_verification"
    STOP_ACCESS_DENIED = "stop_access_denied"


@dataclass
class ChallengeClassification:
    action: ChallengeAction
    challenge_type: ChallengeType
    allow_engine_fallback: bool
    reason: str


class ChallengeClassifier:
    """
    Maps a ChallengeDetection into an explicit compliance-safe action.
    Core invariant: allow_engine_fallback is ALWAYS False for any detected
    CAPTCHA, managed challenge, or access-denied response — fallback is never
    used to circumvent access restrictions.
    """

    def classify(self, detection: ChallengeDetection) -> ChallengeClassification:
        if not detection.detected or detection.challenge_type == ChallengeType.NONE:
            return ChallengeClassification(
                action=ChallengeAction.PROCEED,
                challenge_type=ChallengeType.NONE,
                allow_engine_fallback=True,
                reason="No challenge detected",
            )

        if detection.challenge_type in (
            ChallengeType.RECAPTCHA,
            ChallengeType.HCAPTCHA,
            ChallengeType.CLOUDFLARE_TURNSTILE,
            ChallengeType.MANAGED_CHALLENGE,
        ):
            return ChallengeClassification(
                action=ChallengeAction.PAUSE_FOR_HUMAN_VERIFICATION,
                challenge_type=detection.challenge_type,
                allow_engine_fallback=False,
                reason=f"Authorized human verification required ({detection.challenge_type.value})",
            )

        return ChallengeClassification(
            action=ChallengeAction.STOP_ACCESS_DENIED,
            challenge_type=detection.challenge_type,
            allow_engine_fallback=False,
            reason=f"Access restricted by target host (HTTP {detection.http_status})",
        )
