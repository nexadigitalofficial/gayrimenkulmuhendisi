from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.database.models import (
    AuditLogModel,
    Base,
    CaptchaEventModel,
    ExtractionJobModel,
    PublicProfileModel,
)


class ScraperRepository:
    """SQLAlchemy 2.0 persistence repository (PostgreSQL in production, SQLite for dev/tests)."""

    def __init__(self, database_url: str) -> None:
        connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
        self.engine = create_engine(database_url, future=True, pool_pre_ping=True, connect_args=connect_args)
        self.SessionLocal = sessionmaker(bind=self.engine, expire_on_commit=False, class_=Session)
        Base.metadata.create_all(self.engine)

    def dispose(self) -> None:
        self.engine.dispose()

    # ── Jobs & Persistent Checkpoints ─────────────────────────────────────────
    def create_job(self, job_id: str, target_url: str, domain: str, status: str = "queued") -> Dict[str, Any]:
        with self.SessionLocal() as db:
            row = ExtractionJobModel(id=job_id, target_url=target_url, domain=domain, status=status)
            db.add(row)
            db.commit()
            return self._job_to_dict(row)

    def update_job(
        self,
        job_id: str,
        status: Optional[str] = None,
        selected_engine: Optional[str] = None,
        checkpoint: Optional[Dict[str, Any]] = None,
        error_message: Optional[str] = None,
        profiles_count: Optional[int] = None,
        duplicates_count: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        with self.SessionLocal() as db:
            row = db.get(ExtractionJobModel, job_id)
            if row is None:
                return None
            if status is not None:
                row.status = status
            if selected_engine is not None:
                row.selected_engine = selected_engine
            if checkpoint is not None:
                row.checkpoint_json = json.dumps(checkpoint, ensure_ascii=False)
            if error_message is not None:
                row.error_message = error_message
            if profiles_count is not None:
                row.profiles_count = profiles_count
            if duplicates_count is not None:
                row.duplicates_count = duplicates_count
            row.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(row)
            return self._job_to_dict(row)

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self.SessionLocal() as db:
            row = db.get(ExtractionJobModel, job_id)
            return self._job_to_dict(row) if row else None

    def list_jobs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self.SessionLocal() as db:
            rows = db.scalars(
                select(ExtractionJobModel).order_by(ExtractionJobModel.created_at.desc()).limit(limit)
            ).all()
            return [self._job_to_dict(r) for r in rows]

    # ── Profiles & Duplicate Detection ────────────────────────────────────────
    def save_profiles(self, job_id: str, profiles: List[Dict[str, Any]]) -> Tuple[int, int]:
        """Persist validated profiles; returns (inserted_count, duplicate_count)."""
        inserted = 0
        duplicates = 0
        with self.SessionLocal() as db:
            for p in profiles:
                row = PublicProfileModel(
                    job_id=job_id,
                    fingerprint=p["fingerprint"],
                    source_domain=p.get("source_domain", ""),
                    full_name=p["full_name"],
                    professional_title=p.get("professional_title", ""),
                    profile_url=p.get("profile_url", ""),
                    profile_image_url=p.get("profile_image_url", ""),
                    business_phone=p.get("business_phone", ""),
                    business_email=p.get("business_email", ""),
                    business_address=p.get("business_address", ""),
                )
                try:
                    with db.begin_nested():
                        db.add(row)
                        db.flush()
                    inserted += 1
                except IntegrityError:
                    duplicates += 1
            db.commit()
        return inserted, duplicates

    def list_profiles(self, job_id: Optional[str] = None, limit: int = 200) -> List[Dict[str, Any]]:
        with self.SessionLocal() as db:
            stmt = select(PublicProfileModel).order_by(PublicProfileModel.id.desc()).limit(limit)
            if job_id:
                stmt = stmt.where(PublicProfileModel.job_id == job_id)
            rows = db.scalars(stmt).all()
            return [
                {
                    "id": r.id,
                    "job_id": r.job_id,
                    "fingerprint": r.fingerprint,
                    "source_domain": r.source_domain,
                    "full_name": r.full_name,
                    "professional_title": r.professional_title,
                    "profile_url": r.profile_url,
                    "profile_image_url": r.profile_image_url,
                    "business_phone": r.business_phone,
                    "business_email": r.business_email,
                    "business_address": r.business_address,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ]

    # ── CAPTCHA Challenge Events ──────────────────────────────────────────────
    def record_captcha_event(
        self,
        ticket_id: str,
        job_id: str,
        domain: str,
        url: str,
        engine: str,
        challenge_type: str,
        signals: List[str],
        outcome: str = "paused_pending_verification",
    ) -> Dict[str, Any]:
        with self.SessionLocal() as db:
            row = CaptchaEventModel(
                ticket_id=ticket_id,
                job_id=job_id,
                domain=domain,
                url=url,
                engine=engine,
                challenge_type=challenge_type,
                signals_json=json.dumps(signals, ensure_ascii=False),
                outcome=outcome,
            )
            db.add(row)
            db.commit()
            db.refresh(row)
            return self._captcha_to_dict(row)

    def resolve_captcha_event(self, ticket_id: str, outcome: str, verified_by: str) -> Optional[Dict[str, Any]]:
        with self.SessionLocal() as db:
            row = db.scalar(select(CaptchaEventModel).where(CaptchaEventModel.ticket_id == ticket_id))
            if row is None:
                return None
            row.outcome = outcome
            row.verified_by = verified_by
            row.resolved = True
            row.resolved_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(row)
            return self._captcha_to_dict(row)

    def list_captcha_events(self, limit: int = 100) -> List[Dict[str, Any]]:
        with self.SessionLocal() as db:
            rows = db.scalars(
                select(CaptchaEventModel).order_by(CaptchaEventModel.id.desc()).limit(limit)
            ).all()
            return [self._captcha_to_dict(r) for r in rows]

    # ── Compliance Audit Logs ─────────────────────────────────────────────────
    def save_audit_log(self, entry: Dict[str, Any]) -> None:
        with self.SessionLocal() as db:
            row = AuditLogModel(
                job_id=entry.get("job_id"),
                event_type=entry.get("event_type", "info"),
                url=entry.get("url", ""),
                engine=entry.get("engine", ""),
                outcome=entry.get("outcome", ""),
                details_json=json.dumps(entry.get("details", {}), ensure_ascii=False),
            )
            db.add(row)
            db.commit()

    def list_audit_logs(self, limit: int = 100) -> List[Dict[str, Any]]:
        with self.SessionLocal() as db:
            rows = db.scalars(select(AuditLogModel).order_by(AuditLogModel.id.desc()).limit(limit)).all()
            return [
                {
                    "id": r.id,
                    "job_id": r.job_id,
                    "event_type": r.event_type,
                    "url": r.url,
                    "engine": r.engine,
                    "outcome": r.outcome,
                    "details": json.loads(r.details_json or "{}"),
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ]

    @staticmethod
    def _job_to_dict(r: ExtractionJobModel) -> Dict[str, Any]:
        return {
            "id": r.id,
            "target_url": r.target_url,
            "domain": r.domain,
            "status": r.status,
            "selected_engine": r.selected_engine,
            "checkpoint": json.loads(r.checkpoint_json or "{}"),
            "error_message": r.error_message,
            "profiles_count": r.profiles_count,
            "duplicates_count": r.duplicates_count,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        }

    @staticmethod
    def _captcha_to_dict(r: CaptchaEventModel) -> Dict[str, Any]:
        return {
            "id": r.id,
            "ticket_id": r.ticket_id,
            "job_id": r.job_id,
            "domain": r.domain,
            "url": r.url,
            "engine": r.engine,
            "challenge_type": r.challenge_type,
            "signals": json.loads(r.signals_json or "[]"),
            "outcome": r.outcome,
            "verified_by": r.verified_by,
            "resolved": r.resolved,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "resolved_at": r.resolved_at.isoformat() if r.resolved_at else None,
        }
