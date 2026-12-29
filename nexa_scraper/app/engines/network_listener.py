from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
from urllib.parse import urljoin


@dataclass
class CapturedJsonResponse:
    url: str
    status: int
    resource_type: str
    content_type: str
    payload: Any


class DynamicNetworkListener:
    """
    Standard Playwright `page.on('response')` listener that captures structured
    JSON payloads delivered dynamically via XHR / fetch on JavaScript-rendered pages.

    Compliance rules:
    - Read-only passive observation of HTTP 200 JSON responses.
    - Ignores auth/captcha/telemetry endpoints and oversized binary bodies.
    - Never alters requests, cookies, or access controls.
    """

    _IGNORED_URL_PATTERNS = (
        "google-analytics",
        "googletagmanager",
        "doubleclick",
        "recaptcha",
        "hcaptcha",
        "turnstile",
        "cdn-cgi/challenge",
        "sentry.io",
        "facebook.com/tr",
    )

    def __init__(self, max_payload_bytes: int = 512_000, max_captures: int = 50) -> None:
        self.max_payload_bytes = max_payload_bytes
        self.max_captures = max_captures
        self.captured: List[CapturedJsonResponse] = []

    def _should_ignore_url(self, url: str) -> bool:
        low = (url or "").lower()
        return any(pat in low for pat in self._IGNORED_URL_PATTERNS)

    async def handle_response(self, response: Any) -> None:
        """Async callback compatible with Playwright `page.on('response', ...)`."""
        if len(self.captured) >= self.max_captures:
            return
        try:
            status = int(getattr(response, "status", 0))
            if status != 200:
                return
            url = str(getattr(response, "url", ""))
            if not url or self._should_ignore_url(url):
                return

            req = getattr(response, "request", None)
            rtype = str(getattr(req, "resource_type", "fetch") if req else "fetch").lower()
            if rtype not in ("xhr", "fetch"):
                return

            headers = getattr(response, "headers", {}) or {}
            ctype = str(headers.get("content-type", "")).lower()
            if "json" not in ctype:
                return

            body_bytes = await response.body()
            if not body_bytes or len(body_bytes) > self.max_payload_bytes:
                return

            payload = json.loads(body_bytes.decode("utf-8", errors="ignore"))
            self.captured.append(
                CapturedJsonResponse(
                    url=url,
                    status=status,
                    resource_type=rtype,
                    content_type=ctype,
                    payload=payload,
                )
            )
        except Exception:
            return

    def attach(self, page: Any) -> None:
        """Register the response listener on a Playwright async Page."""
        page.on("response", self.handle_response)

    def as_dicts(self) -> List[Dict[str, Any]]:
        return [
            {
                "url": c.url,
                "status": c.status,
                "resource_type": c.resource_type,
                "payload": c.payload,
            }
            for c in self.captured
        ]


def _pick_str(d: Dict[str, Any], keys: tuple[str, ...]) -> str:
    for k in keys:
        val = d.get(k)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return ""


def extract_records_from_json_payloads(
    captured_items: List[Dict[str, Any]],
    base_url: str,
) -> List[Dict[str, Any]]:
    """
    Recursively scans captured XHR/fetch JSON payloads for public professional
    directory entries (full_name, title, profile_url, image_url, business contact).
    """
    records: List[Dict[str, Any]] = []
    seen_keys = set()

    def _walk(node: Any) -> None:
        if isinstance(node, list):
            for el in node:
                _walk(el)
            return
        if not isinstance(node, dict):
            return

        full_name = _pick_str(node, ("full_name", "fullName", "advisorName", "consultantName", "displayName", "name"))
        title = _pick_str(node, ("professional_title", "jobTitle", "title", "role", "position"))
        raw_url = _pick_str(node, ("profile_url", "profileUrl", "portfolioUrl", "url", "href"))
        raw_img = _pick_str(node, ("profile_image_url", "profileImageUrl", "avatarUrl", "photoUrl", "imageUrl", "image"))
        phone = _pick_str(node, ("business_phone", "businessPhone", "officePhone", "phone", "telephone"))
        email = _pick_str(node, ("business_email", "businessEmail", "email"))
        address = _pick_str(node, ("business_address", "officeAddress", "address", "location"))

        # Require a plausible human/profile object (name + at least one profile attribute)
        if full_name and len(full_name) >= 3 and (title or raw_url or email or phone or raw_img):
            # Ignore generic non-person objects whose "name" looks like a technical key
            if not re.match(r"^[a-z0-9_.\-]+$", full_name):
                profile_url = urljoin(base_url, raw_url) if raw_url and not raw_url.lower().startswith("javascript:") else ""
                image_url = urljoin(base_url, raw_img) if raw_img else ""
                dedup_key = (full_name.lower(), profile_url.lower(), email.lower())
                if dedup_key not in seen_keys:
                    seen_keys.add(dedup_key)
                    records.append(
                        {
                            "full_name": full_name,
                            "professional_title": title,
                            "profile_url": profile_url,
                            "profile_image_url": image_url,
                            "business_phone": phone,
                            "business_email": email,
                            "business_address": address,
                        }
                    )

        for v in node.values():
            if isinstance(v, (dict, list)):
                _walk(v)

    for item in captured_items or []:
        _walk(item.get("payload") if isinstance(item, dict) and "payload" in item else item)

    return records
