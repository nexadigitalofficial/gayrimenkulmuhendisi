from __future__ import annotations

import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional


class ChallengeType(str, Enum):
    NONE = "none"
    RECAPTCHA = "recaptcha"
    HCAPTCHA = "hcaptcha"
    CLOUDFLARE_TURNSTILE = "cloudflare_turnstile"
    MANAGED_CHALLENGE = "managed_challenge"
    ACCESS_DENIED = "access_denied"


@dataclass
class ChallengeDetection:
    detected: bool
    challenge_type: ChallengeType = ChallengeType.NONE
    confidence: float = 0.0
    signals: List[str] = field(default_factory=list)
    http_status: int = 200


class CaptchaDetector:
    """
    Detects CAPTCHA gates, managed browser challenges, and access-denied responses.
    Strictly read-only classification — NEVER attempts covert bypass or solving.
    """

    _PATTERNS: Dict[ChallengeType, List[tuple[str, str]]] = {
        ChallengeType.CLOUDFLARE_TURNSTILE: [
            (r"challenges\.cloudflare\.com/turnstile", "turnstile_script"),
            (r"cf-turnstile", "cf_turnstile_widget"),
            (r"cf_chl_opt", "cf_challenge_opt"),
        ],
        ChallengeType.RECAPTCHA: [
            (r"www\.google\.com/recaptcha", "recaptcha_script"),
            (r"g-recaptcha", "g_recaptcha_widget"),
            (r"grecaptcha\.execute", "recaptcha_v3_call"),
        ],
        ChallengeType.HCAPTCHA: [
            (r"js\.hcaptcha\.com", "hcaptcha_script"),
            (r"h-captcha", "hcaptcha_widget"),
            (r"data-hcaptcha", "hcaptcha_attr"),
        ],
        ChallengeType.MANAGED_CHALLENGE: [
            (r"<title>\s*Just a moment\.\.\.\s*</title>", "cf_just_a_moment_title"),
            (r"Checking your browser before accessing", "checking_browser_text"),
            (r"Verify you are human", "verify_human_prompt"),
            (r"cdn-cgi/challenge-platform", "cf_challenge_platform"),
            (r"px-captcha", "perimeterx_challenge"),
        ],
        ChallengeType.ACCESS_DENIED: [
            (r"Access Denied", "access_denied_text"),
            (r"Olağandışı erişim", "unusual_access_tr"),
            (r"You have been blocked", "blocked_banner"),
            (r"Error 1020", "cloudflare_1020"),
        ],
    }

    def inspect(
        self,
        html: str = "",
        status_code: int = 200,
        headers: Optional[Dict[str, str]] = None,
    ) -> ChallengeDetection:
        hdrs = {k.lower(): str(v) for k, v in (headers or {}).items()}
        signals: List[str] = []

        # Header-level challenge indicators
        if hdrs.get("cf-mitigated", "").lower() == "challenge":
            signals.append("header:cf-mitigated=challenge")

        for ctype in (
            ChallengeType.CLOUDFLARE_TURNSTILE,
            ChallengeType.RECAPTCHA,
            ChallengeType.HCAPTCHA,
            ChallengeType.MANAGED_CHALLENGE,
            ChallengeType.ACCESS_DENIED,
        ):
            matched = []
            for regex, label in self._PATTERNS[ctype]:
                if re.search(regex, html or "", re.IGNORECASE):
                    matched.append(label)
            if matched:
                all_sig = signals + matched
                return ChallengeDetection(
                    detected=True,
                    challenge_type=ctype,
                    confidence=min(1.0, 0.75 + 0.1 * len(all_sig)),
                    signals=all_sig,
                    http_status=status_code,
                )

        if signals:
            return ChallengeDetection(
                detected=True,
                challenge_type=ChallengeType.MANAGED_CHALLENGE,
                confidence=0.9,
                signals=signals,
                http_status=status_code,
            )

        if status_code in (401, 403, 429):
            return ChallengeDetection(
                detected=True,
                challenge_type=ChallengeType.ACCESS_DENIED,
                confidence=0.85,
                signals=[f"http_status:{status_code}"],
                http_status=status_code,
            )

        return ChallengeDetection(detected=False, challenge_type=ChallengeType.NONE, http_status=status_code)
