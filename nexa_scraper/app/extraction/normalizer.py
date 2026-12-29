from __future__ import annotations

import hashlib
import re
import urllib.parse
from typing import Any, Dict


class ProfileNormalizer:
    """Cleans whitespace, standardizes phone/email/URLs, and computes a deterministic fingerprint."""

    @staticmethod
    def clean_text(val: Any) -> str:
        return re.sub(r"\s+", " ", str(val or "")).strip()

    @staticmethod
    def normalize_phone(raw: str) -> str:
        s = re.sub(r"[^\d+]", "", str(raw or ""))
        if not s:
            return ""
        if s.startswith("0") and len(s) == 11:
            return "+90" + s[1:]
        if s.startswith("90") and len(s) == 12:
            return "+" + s
        return s

    @staticmethod
    def normalize_email(raw: str) -> str:
        return str(raw or "").strip().lower()

    @staticmethod
    def normalize_url(raw: str) -> str:
        s = str(raw or "").strip()
        if not s:
            return ""
        parts = urllib.parse.urlsplit(s)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            return ""
        return urllib.parse.urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, parts.query, ""))

    def normalize(self, record: Dict[str, Any], source_domain: str = "") -> Dict[str, Any]:
        full_name = self.clean_text(record.get("full_name"))
        title = self.clean_text(record.get("professional_title"))
        profile_url = self.normalize_url(record.get("profile_url", ""))
        image_url = self.normalize_url(record.get("profile_image_url", ""))
        phone = self.normalize_phone(record.get("business_phone", ""))
        email = self.normalize_email(record.get("business_email", ""))
        address = self.clean_text(record.get("business_address"))

        domain = source_domain.lower().strip()
        if not domain and profile_url:
            domain = urllib.parse.urlsplit(profile_url).netloc.lower()

        fp_basis = f"{domain}|{profile_url or full_name.lower()}|{email}|{phone}"
        fingerprint = hashlib.sha256(fp_basis.encode("utf-8")).hexdigest()

        return {
            "fingerprint": fingerprint,
            "source_domain": domain,
            "full_name": full_name,
            "professional_title": title,
            "profile_url": profile_url,
            "profile_image_url": image_url,
            "business_phone": phone,
            "business_email": email,
            "business_address": address,
        }
