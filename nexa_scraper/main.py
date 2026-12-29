from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.api.routes import build_router
from app.core.config import Settings, get_settings
from app.core.orchestrator import ScraperOrchestrator


def create_app(settings: Settings | None = None, orchestrator: ScraperOrchestrator | None = None) -> FastAPI:
    cfg = settings or get_settings()
    orch = orchestrator or ScraperOrchestrator(settings=cfg)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        await orch.shutdown()

    app = FastAPI(
        title="NEXA Scraper V2 — Enterprise Resilient Extraction Engine",
        version="2.0.0",
        lifespan=lifespan,
    )
    app.state.orchestrator = orch
    app.include_router(build_router(orch))
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=False)
