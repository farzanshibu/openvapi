import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from openvapi_db.session import get_engine
from sqlalchemy import text

from .config import get_settings
from .routers import ROUTERS

logger = logging.getLogger("openvapi.api")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Probe DB connectivity on startup; log and continue if it's not reachable.
    try:
        async with get_engine().connect() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("database connectivity OK")
    except Exception as exc:  # noqa: BLE001 - never crash startup on a failed ping
        logger.warning("database connectivity check failed: %s", exc)
    yield


def create_app() -> FastAPI:
    # Load repo-root .env into os.environ so packages/database (which reads os.environ
    # directly) works under `make dev`/uvicorn. Runs before the lazy engine is built;
    # does not override real env vars, so docker/cloud deploys are unaffected.
    load_dotenv()

    app = FastAPI(title="openvapi API", version="0.1.0", lifespan=lifespan)

    # Allow the dashboard's browser origin through; without this the preflight
    # OPTIONS on /auth/* etc. is rejected (405) and the SPA can't call the API.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health() -> dict:
        return {"status": "ok"}

    for router in ROUTERS:
        app.include_router(router)

    return app


app = create_app()
