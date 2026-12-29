from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional


class VerificationStatus(str, Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


@dataclass
class VerificationTicket:
    ticket_id: str
    job_id: str
    url: str
    challenge_type: str
    status: VerificationStatus = VerificationStatus.PENDING
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    resolved_at: Optional[str] = None
    verified_by: Optional[str] = None
    notes: str = ""
    supplied_html: Optional[str] = None


class HumanVerificationCoordinator:
    """
    Manages authorized human-in-the-loop verification tickets.
    When a challenge is detected, jobs pause cleanly and wait until an
    authorized operator explicitly marks the ticket verified (optionally
    providing the authorized HTML snapshot) or rejected.
    """

    def __init__(self) -> None:
        self._tickets: Dict[str, VerificationTicket] = {}

    def create_ticket(
        self,
        ticket_id: str,
        job_id: str,
        url: str,
        challenge_type: str,
    ) -> VerificationTicket:
        ticket = VerificationTicket(
            ticket_id=ticket_id,
            job_id=job_id,
            url=url,
            challenge_type=challenge_type,
        )
        self._tickets[ticket_id] = ticket
        return ticket

    def get_ticket(self, ticket_id: str) -> Optional[VerificationTicket]:
        return self._tickets.get(ticket_id)

    def get_by_job(self, job_id: str) -> Optional[VerificationTicket]:
        for t in reversed(list(self._tickets.values())):
            if t.job_id == job_id:
                return t
        return None

    def approve(
        self,
        ticket_id: str,
        verified_by: str,
        notes: str = "",
        supplied_html: Optional[str] = None,
    ) -> VerificationTicket:
        ticket = self._tickets.get(ticket_id)
        if ticket is None:
            raise KeyError(f"Verification ticket not found: {ticket_id}")
        ticket.status = VerificationStatus.VERIFIED
        ticket.verified_by = verified_by
        ticket.notes = notes
        ticket.supplied_html = supplied_html
        ticket.resolved_at = datetime.now(timezone.utc).isoformat()
        return ticket

    def reject(self, ticket_id: str, verified_by: str, notes: str = "") -> VerificationTicket:
        ticket = self._tickets.get(ticket_id)
        if ticket is None:
            raise KeyError(f"Verification ticket not found: {ticket_id}")
        ticket.status = VerificationStatus.REJECTED
        ticket.verified_by = verified_by
        ticket.notes = notes
        ticket.resolved_at = datetime.now(timezone.utc).isoformat()
        return ticket

    def list_tickets(self, status: Optional[VerificationStatus] = None) -> List[VerificationTicket]:
        items = list(self._tickets.values())
        if status is not None:
            items = [t for t in items if t.status == status]
        return items
