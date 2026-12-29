from __future__ import annotations

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from app.core.orchestrator import ScraperOrchestrator
from app.monitoring.metrics import METRICS


class CreateJobRequest(BaseModel):
    url: str = Field(..., description="Public URL to extract")
    require_js: bool = Field(default=False, description="Skip non-JS engines")
    preferred_order: Optional[List[str]] = Field(default=None, description="Optional engine order override")


class VerifyTicketRequest(BaseModel):
    verified_by: str = Field(..., min_length=2, description="Authorized operator identifier")
    notes: str = Field(default="")
    supplied_html: Optional[str] = Field(
        default=None,
        description="Optional authorized HTML snapshot captured after human verification",
    )


def build_router(orchestrator: ScraperOrchestrator) -> APIRouter:
    router = APIRouter()

    @router.get("/health")
    async def health():
        return {
            "status": "shutting_down" if orchestrator.is_shutting_down else "ok",
            "app": orchestrator.settings.app_name,
            "environment": orchestrator.settings.environment,
        }

    @router.get("/metrics")
    async def prometheus_metrics():
        return Response(content=METRICS.render_prometheus(), media_type="text/plain; version=0.0.4")

    @router.get("/api/v2/engines/health")
    async def engines_health():
        return {"engines": await orchestrator.engines_health()}

    @router.post("/api/v2/jobs")
    async def create_and_run_job(req: CreateJobRequest):
        return await orchestrator.run_job(
            url=req.url,
            require_js=req.require_js,
            preferred_order=req.preferred_order,
        )

    @router.get("/api/v2/jobs")
    async def list_jobs(limit: int = 50):
        return {"jobs": orchestrator.repo.list_jobs(limit=limit)}

    @router.get("/api/v2/jobs/{job_id}")
    async def get_job(job_id: str):
        job = orchestrator.repo.get_job(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return {"job": job, "profiles": orchestrator.repo.list_profiles(job_id=job_id)}

    @router.get("/api/v2/profiles")
    async def list_profiles(job_id: Optional[str] = None, limit: int = 200):
        return {"profiles": orchestrator.repo.list_profiles(job_id=job_id, limit=limit)}

    @router.get("/api/v2/captcha/events")
    async def list_captcha_events(limit: int = 100):
        return {
            "events": orchestrator.repo.list_captcha_events(limit=limit),
            "pending_tickets": [t.__dict__ for t in orchestrator.human_verification.list_tickets()],
        }

    @router.post("/api/v2/captcha/tickets/{ticket_id}/verify")
    async def verify_captcha_ticket(ticket_id: str, req: VerifyTicketRequest):
        try:
            return await orchestrator.resume_after_verification(
                ticket_id=ticket_id,
                verified_by=req.verified_by,
                notes=req.notes,
                supplied_html=req.supplied_html,
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc))

    @router.get("/api/v2/audit")
    async def list_audit_logs(limit: int = 100):
        return {"audit_logs": orchestrator.repo.list_audit_logs(limit=limit)}

    @router.get("/dashboard", response_class=HTMLResponse)
    async def control_panel_dashboard():
        engines = await orchestrator.engines_health()
        events = orchestrator.repo.list_captcha_events(limit=25)
        jobs = orchestrator.repo.list_jobs(limit=25)

        eng_rows = "".join(
            f"<tr><td><strong>{e['engine']}</strong></td>"
            f"<td>{'✅ Healthy' if e['healthy'] else '⚠️ Unavailable'}</td>"
            f"<td>{'Yes' if e.get('supports_js') else 'No'}</td>"
            f"<td>{e['circuit_breaker']['state']}</td>"
            f"<td>{e['circuit_breaker']['total_successes']} / {e['circuit_breaker']['total_failures']}</td></tr>"
            for e in engines
        )
        cap_rows = "".join(
            f"<tr><td><code>{ev['ticket_id']}</code></td><td>{ev['domain']}</td>"
            f"<td>{ev['challenge_type']}</td><td>{ev['outcome']}</td>"
            f"<td>{ev['verified_by'] or '—'}</td></tr>"
            for ev in events
        ) or "<tr><td colspan='5' style='color:#94a3b8'>No CAPTCHA or access challenge events recorded.</td></tr>"

        job_rows = "".join(
            f"<tr><td><code>{j['id']}</code></td><td>{j['domain']}</td>"
            f"<td>{j['status']}</td><td>{j['selected_engine'] or '—'}</td>"
            f"<td>{j['profiles_count']} (+{j['duplicates_count']} dup)</td></tr>"
            for j in jobs
        ) or "<tr><td colspan='5' style='color:#94a3b8'>No jobs executed yet.</td></tr>"

        return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>NEXA Scraper V2 — Enterprise Control Panel</title>
  <style>
    body {{ margin:0; padding:24px; background:#060a13; color:#f8fafc; font-family:Inter,system-ui,sans-serif; }}
    .wrap {{ max-width:1180px; margin:0 auto; }}
    h1 {{ color:#ead7ad; margin:0 0 6px; }}
    .sub {{ color:#94a3b8; font-size:13px; margin-bottom:22px; }}
    .card {{ background:#0d1628; border:1px solid rgba(201,164,92,0.28); border-radius:16px; padding:18px; margin-bottom:18px; }}
    h2 {{ margin:0 0 12px; font-size:16px; color:#c9a45c; text-transform:uppercase; letter-spacing:0.06em; }}
    table {{ width:100%; border-collapse:collapse; font-size:13px; }}
    th, td {{ padding:9px 10px; border-bottom:1px solid rgba(255,255,255,0.07); text-align:left; }}
    th {{ color:#94a3b8; font-size:11.5px; text-transform:uppercase; }}
    code {{ color:#ead7ad; }}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>NEXA Scraper V2 — Enterprise Control Panel</h1>
    <div class="sub">Compliant Multi-Engine Extraction · Engine Health · CAPTCHA Human-in-the-Loop Dashboard · <a href="/metrics" style="color:#ead7ad">/metrics</a> · <a href="/docs" style="color:#ead7ad">/docs</a></div>
    <div class="card">
      <h2>1. Engine Health &amp; Circuit Breakers</h2>
      <table><thead><tr><th>Engine</th><th>Status</th><th>JS</th><th>Circuit</th><th>OK / Fail</th></tr></thead><tbody>{eng_rows}</tbody></table>
    </div>
    <div class="card">
      <h2>2. CAPTCHA &amp; Challenge Events</h2>
      <table><thead><tr><th>Ticket</th><th>Domain</th><th>Challenge</th><th>Outcome</th><th>Verified By</th></tr></thead><tbody>{cap_rows}</tbody></table>
    </div>
    <div class="card">
      <h2>3. Recent Extraction Jobs</h2>
      <table><thead><tr><th>Job ID</th><th>Domain</th><th>Status</th><th>Engine</th><th>Profiles</th></tr></thead><tbody>{job_rows}</tbody></table>
    </div>
  </div>
</body>
</html>"""

    return router
