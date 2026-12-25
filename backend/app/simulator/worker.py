"""
Standalone continuous cricket match simulator worker.

Usage:
    python -m app.simulator.worker

Guarantees single-active-writer per match via PostgreSQL advisory locks
(falling back to atomic DB heartbeat lease on non-PostgreSQL databases).
"""

import asyncio
import hashlib
import logging
import os
import signal
import socket
import sys
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import inspect, text

from app.ai.commentary_service import generate_ball_commentary
from app.ai.summary_service import create_and_save_innings_summary
from app.core.config import get_settings
from app.database.init_db import ensure_demo_match, ensure_tables
from app.database.session import get_engine, get_session_factory
from app.models.ball import Ball
from app.models.match import Match, SimulatorState
from app.services.prediction_service import get_leaderboard
from app.simulator.engine import simulate_next_ball
from app.websocket.redis_bus import event_bus, publish_event_sync

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("krikbuzz.simulator.worker")

LEASE_TTL_SECONDS = 15


def _advisory_lock_key(match_id: str) -> int:
    digest = hashlib.sha256(f"krikbuzz_sim_{match_id}".encode("utf-8")).digest()
    # Signed 63-bit positive integer for PostgreSQL pg_try_advisory_lock(bigint)
    return int.from_bytes(digest[:8], byteorder="big", signed=False) & 0x7FFFFFFFFFFFFFFF


class SimulatorLeaderLock:
    """Single-writer leader election using Postgres advisory lock or DB heartbeat lease."""

    def __init__(self, match_id: str, worker_id: str) -> None:
        self.match_id = match_id
        self.worker_id = worker_id
        self._pg_conn = None
        self._lock_key = _advisory_lock_key(match_id)
        self._held = False

    def try_acquire(self) -> bool:
        settings = get_settings()
        if settings.is_postgres:
            if self._held and self._pg_conn is not None:
                return True
            try:
                engine = get_engine()
                conn = engine.connect()
                acquired = conn.execute(
                    text("SELECT pg_try_advisory_lock(:key)"),
                    {"key": self._lock_key},
                ).scalar()
                if acquired:
                    self._pg_conn = conn
                    self._held = True
                    self._update_heartbeat()
                    return True
                conn.close()
                return False
            except Exception as exc:
                logger.warning("Advisory lock check failed: %s", exc)
                return False

        # Portable DB lease fallback (SQLite / local dev)
        session_factory = get_session_factory()
        db = session_factory()
        try:
            now = datetime.now(timezone.utc)
            cutoff = now - timedelta(seconds=LEASE_TTL_SECONDS)
            state = db.query(SimulatorState).filter(SimulatorState.match_id == self.match_id).first()
            if state is None:
                return False
            if (
                state.worker_id is None
                or state.worker_id == self.worker_id
                or state.last_heartbeat is None
                or (
                    state.last_heartbeat.replace(tzinfo=timezone.utc)
                    if state.last_heartbeat.tzinfo is None
                    else state.last_heartbeat
                ) < cutoff
            ):
                state.worker_id = self.worker_id
                state.last_heartbeat = now
                db.commit()
                self._held = True
                return True
            return False
        finally:
            db.close()

    def _update_heartbeat(self) -> None:
        session_factory = get_session_factory()
        db = session_factory()
        try:
            state = db.query(SimulatorState).filter(SimulatorState.match_id == self.match_id).first()
            if state is not None:
                state.worker_id = self.worker_id
                state.last_heartbeat = datetime.now(timezone.utc)
                db.commit()
        finally:
            db.close()

    def release(self) -> None:
        if self._pg_conn is not None:
            try:
                self._pg_conn.execute(
                    text("SELECT pg_advisory_unlock(:key)"),
                    {"key": self._lock_key},
                )
            except Exception:
                pass
            try:
                self._pg_conn.close()
            except Exception:
                pass
            self._pg_conn = None
        else:
            session_factory = get_session_factory()
            db = session_factory()
            try:
                state = db.query(SimulatorState).filter(SimulatorState.match_id == self.match_id).first()
                if state is not None and state.worker_id == self.worker_id:
                    state.worker_id = None
                    db.commit()
            except Exception:
                pass
            finally:
                db.close()
        self._held = False


async def _emit_event(match_id: str, payload: dict) -> None:
    """Publish event via Redis Pub/Sub (or directly via in-process EventBus when embedded)."""
    published_redis = await asyncio.to_thread(publish_event_sync, match_id, payload)
    if not published_redis:
        await event_bus.publish(match_id, payload)


async def _async_commentary_task(match_id: str, seq: int, ball_event: dict) -> None:
    commentary = await generate_ball_commentary(ball_event)
    session_factory = get_session_factory()
    db = session_factory()
    try:
        ball = db.query(Ball).filter(Ball.match_id == match_id, Ball.seq == seq).first()
        if ball is not None:
            ball.commentary = commentary
            db.commit()
    finally:
        db.close()

    await _emit_event(
        match_id,
        {
            "type": "commentary",
            "match_id": match_id,
            "seq": seq,
            "commentary": commentary,
        },
    )


async def _async_innings_summary_task(
    match_id: str,
    innings: int,
    cycle_number: int,
    cycle_start_seq: int,
) -> None:
    session_factory = get_session_factory()
    db = session_factory()
    try:
        match = db.query(Match).filter(Match.id == match_id).first()
        if match is None:
            return
        summary = await create_and_save_innings_summary(
            db, match, innings, cycle_number, cycle_start_seq
        )
    finally:
        db.close()

    await _emit_event(
        match_id,
        {
            "type": "innings_summary",
            "match_id": match_id,
            "summary": summary,
        },
    )


async def _wait_for_migrations(stop_event: asyncio.Event) -> bool:
    """In PostgreSQL production, wait for Alembic migrations instead of calling create_all()."""
    engine = get_engine()
    while not stop_event.is_set():
        try:
            tables = await asyncio.to_thread(lambda: set(inspect(engine).get_table_names()))
            if {"matches", "simulator_states", "balls"}.issubset(tables):
                return True
            logger.info("Waiting for Alembic migrations to create schema tables...")
        except Exception as exc:
            logger.warning("Database readiness check failed (%s); retrying in 3s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=3.0)
        except asyncio.TimeoutError:
            pass
    return False


async def run_worker(install_signal_handlers: bool = True) -> None:
    settings = get_settings()
    match_id = settings.demo_match_id
    interval = max(1.0, float(settings.simulator_interval_seconds))
    worker_id = f"{socket.gethostname()}-{os.getpid()}"

    stop_event = asyncio.Event()

    def _handle_stop(*_args) -> None:
        logger.info("Shutdown signal received; stopping simulator worker '%s'", worker_id)
        stop_event.set()

    if install_signal_handlers:
        for sig in (signal.SIGINT, signal.SIGTERM):
            try:
                signal.signal(sig, _handle_stop)
            except (ValueError, OSError):
                pass
        if not settings.redis_url:
            logger.warning(
                "Standalone worker running without REDIS_URL. "
                "For instant in-process WebSocket delivery locally, run only the FastAPI backend "
                "(embedded simulator auto-enables in development without Redis) or configure REDIS_URL."
            )

    if settings.is_postgres:
        ready = await _wait_for_migrations(stop_event)
        if not ready:
            return
    else:
        ensure_tables()

    session_factory = get_session_factory()
    db = session_factory()
    try:
        ensure_demo_match(db)
    finally:
        db.close()

    lock = SimulatorLeaderLock(match_id, worker_id)

    logger.info(
        "Simulator worker '%s' started for match '%s' (interval=%.1fs, embedded=%s)",
        worker_id,
        match_id,
        interval,
        not install_signal_handlers,
    )

    background_tasks = set()
    try:
        while not stop_event.is_set():
            if not lock.try_acquire():
                logger.info("Another worker holds the lock for '%s'; waiting...", match_id)
                try:
                    await asyncio.wait_for(stop_event.wait(), timeout=5.0)
                except asyncio.TimeoutError:
                    pass
                continue

            db = session_factory()
            try:
                sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
                if sim_state is None:
                    ensure_demo_match(db)
                    sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()

                sim_state.worker_id = worker_id
                sim_state.last_heartbeat = datetime.now(timezone.utc)
                db.commit()

                if not sim_state.running:
                    await asyncio.sleep(1.5)
                    continue

                result = simulate_next_ball(db, match_id)
                if result is None:
                    await asyncio.sleep(interval)
                    continue

                # 1. Immediately publish ball to Redis Pub/Sub (never wait for Gemini!)
                await _emit_event(match_id, result.ball_event)
                logger.info(
                    "Ball seq=%d | inn=%d %d.%d | %s | runs=%d wicket=%s",
                    result.ball_event["seq"],
                    result.ball_event["innings"],
                    result.ball_event["over"],
                    result.ball_event["ball"],
                    result.ball_event["batting_team"],
                    result.ball_event["total_runs"],
                    result.ball_event["wicket"],
                )

                # 2. If predictions were scored, publish updated leaderboard
                if result.scored_predictions_count > 0:
                    leaderboard = [e.model_dump() for e in get_leaderboard(db, match_id)]
                    await _emit_event(
                        match_id,
                        {
                            "type": "leaderboard",
                            "match_id": match_id,
                            "leaderboard": leaderboard,
                        },
                    )

                # 3. Fire-and-forget async AI commentary task
                c_task = asyncio.create_task(
                    _async_commentary_task(
                        match_id, result.ball_event["seq"], result.ball_event
                    )
                )
                background_tasks.add(c_task)
                c_task.add_done_callback(background_tasks.discard)

                # 4. If an innings ended, generate & save verified 3-highlight summary
                if result.innings_ended and result.ended_innings_number is not None:
                    s_task = asyncio.create_task(
                        _async_innings_summary_task(
                            match_id,
                            result.ended_innings_number,
                            result.cycle_number,
                            result.cycle_start_seq,
                        )
                    )
                    background_tasks.add(s_task)
                    s_task.add_done_callback(background_tasks.discard)

                # Pause slightly longer after match completion before starting next cycle
                sleep_time = 6.0 if result.match_completed else interval
            except Exception as exc:
                logger.exception("Simulator tick error: %s", exc)
                sleep_time = interval
            finally:
                db.close()

            try:
                await asyncio.wait_for(stop_event.wait(), timeout=sleep_time)
            except asyncio.TimeoutError:
                pass
    finally:
        lock.release()
        if background_tasks:
            await asyncio.gather(*background_tasks, return_exceptions=True)
        logger.info("Simulator worker '%s' stopped cleanly.", worker_id)


def main() -> None:
    try:
        asyncio.run(run_worker())
    except KeyboardInterrupt:
        sys.exit(0)


if __name__ == "__main__":
    main()
