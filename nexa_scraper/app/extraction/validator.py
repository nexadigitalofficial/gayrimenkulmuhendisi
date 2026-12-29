from __future__ import annotations

import re
from typing import Any, Dict, List, Tuple
from pydantic import BaseModel, Field, field_validator


class ValidatedPublicProfile(BaseModel):
    fingerprint: str = Field(min_length=16, max_length=64)
    source_domain: str = ""
    full_name: str = Field(min_length=2, max_length=255)
    professional_title: str = ""
    profile_url: str = ""
    profile_image_url: str = ""
    business_phone: str = ""
    business_email: str = ""
    business_address: str = ""

    @field_validator("business_email")
    @classmethod
    def check_email(cls, v: str) -> str:
        if v and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError(f"Invalid business_email: {v}")
        return v

    @field_validator("profile_url", "profile_image_url")
    @classmethod
    def check_url(cls, v: str) -> str:
        if v and not v.startswith(("http://", "https://")):
            raise ValueError(f"Invalid URL: {v}")
        return v


class ProfileValidator:
    """Validates normalized profile dicts via Pydantic and filters invalid records."""

    def validate_batch(self, records: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        valid: List[Dict[str, Any]] = []
        rejected: List[Dict[str, Any]] = []
        for rec in records:
            try:
                model = ValidatedPublicProfile(**rec)
                valid.append(model.model_dump())
            except Exception as exc:
                rejected.append({"record": rec, "error": str(exc)})
        return valid, rejected
