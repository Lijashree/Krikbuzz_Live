"""Krikbuzz Live FastAPI application entry point."""

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.database.init_db import ensure_tables, init_db
from app.database.session import get_session_factory
from app.routers import admin, ai, auth, chat, health, matches, predictions, ws
from app.websocket.db_relay import local_db_relay
from app.websocket.manager import ws_manager
from app.websocket.redis_bus import event_bus

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("krikbuzz.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.validate_production_secrets()

    # Ensure tables exist for SQLite local/test runs (Postgres uses Alembic migrations in prod)
    if not settings.is_postgres:
        ensure_tables()

    session_factory = get_session_factory()
    db = session_factory()
    try:
        init_db(db)
    except Exception as exc:
        logger.warning("Startup init_db note: %s", exc)
    finally:
        db.close()

    # Start Redis Pub/Sub subscriber forwarding to local WebSocket rooms
    await event_bus.start(ws_manager.broadcast_to_match)

    # Embedded simulator:
    #   - Auto-enabled in local development when REDIS_URL is not configured
    #     so API + WebSockets + simulator share the same EventBus process.
    #   - Disabled in production, testing, or when REDIS_URL is set (use separate worker).
    embedded_sim_task: Optional[asyncio.Task] = None
    db_relay_task: Optional[asyncio.Task] = None
    if settings.should_run_embedded_simulator:
        logger.info(
            "Starting embedded simulator inside FastAPI process "
            "(SIMULATOR_ENABLED_IN_API=%s, REDIS_URL=%s).",
            settings.simulator_enabled_in_api,
            "set" if settings.redis_url else "unset",
        )
        from app.simulator.worker import run_worker

        embedded_sim_task = asyncio.create_task(run_worker(install_signal_handlers=False))
    elif (
        not event_bus.is_redis_connected
        and settings.environment.lower() == "development"
    ):
        # Fallback for developers explicitly running a separate worker without Redis
        local_db_relay.reset()
        db_relay_task = asyncio.create_task(
            local_db_relay.run_forever(
                ws_manager,
                interval_seconds=settings.local_db_relay_interval_seconds,
            )
        )

    try:
        yield
    finally:
        for task in (embedded_sim_task, db_relay_task):
            if task is not None:
                task.cancel()
                try:
                    await task
                except (asyncio.CancelledError, Exception):
                    pass
        await event_bus.stop()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Krikbuzz Live API",
        description="Real-time live cricket match centre with WebSockets, Redis Pub/Sub, predictions, chat moderation, and Gemini AI.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(matches.router)
    app.include_router(predictions.router)
    app.include_router(chat.router)
    app.include_router(ai.router)
    app.include_router(admin.router)
    app.include_router(ws.router)

    return app


app = create_app()
