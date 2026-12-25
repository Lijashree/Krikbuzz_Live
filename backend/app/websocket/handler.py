"""WebSocket endpoint handler with atomic replay-to-live handoff and heartbeats."""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import WebSocket, WebSocketDisconnect

from app.database.session import get_session_factory
from app.models.ball import Ball
from app.models.match import Match
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

HEARTBEAT_INTERVAL_SECONDS = 20.0


def _fetch_replay_balls(match_id: str, since: int, upper_exclusive: Optional[int] = None) -> List[Dict]:
    session_factory = get_session_factory()
    db = session_factory()
    try:
        query = db.query(Ball).filter(Ball.match_id == match_id, Ball.seq > since)
        if upper_exclusive is not None:
            query = query.filter(Ball.seq < upper_exclusive)
        rows = query.order_by(Ball.seq.asc()).all()
        return [b.to_event_dict() for b in rows]
    finally:
        db.close()


def _match_exists(match_id: str) -> bool:
    session_factory = get_session_factory()
    db = session_factory()
    try:
        return db.query(Match.id).filter(Match.id == match_id).first() is not None
    finally:
        db.close()


async def handle_match_websocket(websocket: WebSocket, match_id: str, since: int = 0) -> None:
    """
    Serve /ws?matchId=demo&since=100.
    Guarantees:
      1. Subscribe/register BEFORE querying DB replay so live balls arriving during replay are buffered.
      2. Replay missing balls (seq > since) in ascending order.
      3. Flush buffered events with gap backfill & dedup so zero balls are lost or duplicated.
      4. Maintain connection with periodic heartbeat pings.
    """
    exists = await asyncio.to_thread(_match_exists, match_id)
    if not exists:
        await websocket.accept()
        await websocket.send_json({"type": "error", "detail": f"Match '{match_id}' not found"})
        await websocket.close(code=4404)
        return

    await websocket.accept()
    safe_since = max(0, since)

    # STEP 1: Register BEFORE replay query so concurrent live broadcasts get buffered
    conn = await ws_manager.register_for_replay(websocket, match_id, safe_since)

    heartbeat_task: Optional[asyncio.Task] = None
    try:
        # Notify client of active subscription
        await websocket.send_json(
            {
                "type": "connected",
                "match_id": match_id,
                "since": safe_since,
            }
        )

        # STEP 2: Replay missed deliveries from PostgreSQL
        replay_balls = await asyncio.to_thread(_fetch_replay_balls, match_id, safe_since)
        for ball_event in replay_balls:
            ok = await ws_manager.send_ball_event(conn, ball_event)
            if not ok:
                return

        # STEP 3: Flush buffered live deliveries & switch seamlessly to live mode
        ok = await ws_manager.finish_replay_and_flush(conn, _fetch_replay_balls)
        if not ok:
            return

        # Send replay completion marker so UI knows initial sync is done
        async with conn.send_lock:
            await websocket.send_json(
                {
                    "type": "replay_complete",
                    "match_id": match_id,
                    "last_seq": conn.last_sent_seq,
                }
            )

        # STEP 4: Heartbeat loop + receive loop
        async def _heartbeat() -> None:
            while True:
                await asyncio.sleep(HEARTBEAT_INTERVAL_SECONDS)
                async with conn.send_lock:
                    await websocket.send_json(
                        {
                            "type": "ping",
                            "ts": datetime.now(timezone.utc).isoformat(),
                        }
                    )

        heartbeat_task = asyncio.create_task(_heartbeat())

        while True:
            try:
                data = await websocket.receive_json()
            except ValueError:
                continue
            msg_type = data.get("type") if isinstance(data, dict) else None
            if msg_type == "ping":
                async with conn.send_lock:
                    await websocket.send_json(
                        {
                            "type": "pong",
                            "ts": datetime.now(timezone.utc).isoformat(),
                        }
                    )
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.debug("WebSocket closed for match '%s': %s", match_id, exc)
    finally:
        if heartbeat_task is not None:
            heartbeat_task.cancel()
            try:
                await heartbeat_task
            except (asyncio.CancelledError, Exception):
                pass
        await ws_manager.unregister(conn)
