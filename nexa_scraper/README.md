# NEXA Scraper V2 — Enterprise Resilient Extraction Engine

Modular, compliance-first, multi-engine extraction platform designed to run cleanly alongside existing `gayrimenkulmuhendisi-main` / `NEXA.OS` modules without breaking production code.

---

## Migration Plan (Zero-Downtime, Side-by-Side)

1. **Preserve Existing Production Modules:** Legacy `app.py`, `nexa_office_crawler.py`, `nexa_team_extractor.py`, and `nexa_drive_puller.py` remain untouched and operational.
2. **Deploy `nexa_scraper/` as an Isolated Service:** Run FastAPI on port `8080` backed by PostgreSQL 16 + Redis 7 (`docker compose up --build`).
3. **Gradual Cutover:**
   - Phase 1: Point new public directory extraction jobs to `POST http://localhost:8080/api/v2/jobs`.
   - Phase 2: Monitor engine health (`/api/v2/engines/health`), Prometheus metrics (`/metrics`), and CAPTCHA events (`/api/v2/captcha/events`) via `/dashboard`.
   - Phase 3: Route authorized human-in-the-loop tickets to `/api/v2/captcha/tickets/{ticket_id}/verify`.

---

## Architecture & Compliance Invariants

* **6 Pluggable Engines:** `httpx`, `scrapy`, `playwright`, `selenium`, `browserless` (optional), `firecrawl` (optional).
* **Strict Non-Bypass Guarantee:** `ChallengeClassifier` sets `allow_engine_fallback = False` for all detected `reCAPTCHA`, `hCaptcha`, `Cloudflare Turnstile`, managed challenges, and `401/403/429` access-denied responses. Fallback only handles genuine technical faults (timeouts, 5xx, uninstalled engines, JS-only requirements).
* **Human-in-the-Loop Verification:** Jobs encountering a challenge pause cleanly with a persistent checkpoint (`status = paused_human_verification`) and resume only after an authorized operator resolves the ticket.
* **Persistence & Deduplication:** SQLAlchemy 2.0 models (`extraction_jobs`, `public_profiles` with SHA-256 `fingerprint` unique constraint, `captcha_events`, `compliance_audit_logs`).

---

## Local Quick Start

```powershell
cd nexa_scraper
pip install -r requirements.txt
pytest -v
uvicorn main:app --host 0.0.0.0 --port 8080
```

Open:
- Control Panel & Dashboards: `http://127.0.0.1:8080/dashboard`
- Interactive OpenAPI Docs: `http://127.0.0.1:8080/docs`
- Prometheus Metrics: `http://127.0.0.1:8080/metrics`

## Docker Deployment (FastAPI + PostgreSQL 16 + Redis 7)

```powershell
cd nexa_scraper
docker compose up --build -d
```
