"""
Lightweight local development DB-to-WebSocket relay.

Used ONLY when:
  - ENVIRONMENT is 'development'
  - REDIS_URL is not configured / Redis Pub/Sub is unavailable
  - The simulator is NOT running inside this FastAPI process (e.g. a developer
    runs the standalone worker in a second terminal without Redis).

In production (or whenever Redis Pub/Sub is connected) this relay does NOT run.
"""

import asyncio
import logging
from typing import Dict, List, Optional, Tuple

from sqlalchemy import func

from app.database.session import get_session_factory
from app.models.ball import Ball
from app.websocket.manager import ConnectionManager

logger = logging.getLogger("krikbuzz.ws.db_relay")


class LocalDatabaseRelay:
    """Polls newly persisted deliveries for active WS rooms when Redis is absent."""

    def __init__(self) -> None:
        self._last_seen_seq: Dict[str, int] = {}
        self._commentary_sent: Dict[Tuple[str, int], str] = {}

    def reset(self) -> None:
        self._last_seen_seq.clear()
        self._commentary_sent.clear()

    def _collect_new_events(self, match_ids: List[str]) -> List[Tuple[str, dict]]:
        if not match_ids:
            return []

        events: List[Tuple[str, dict]] = []
        session_factory = get_session_factory()
        db = session_factory()
        try:
            for match_id in match_ids:
                # First time we observe a room, anchor at current MAX(seq) so
                # historical replay remains solely owned by handler.py.
                if match_id not in self._last_seen_seq:
                    current_max = (
                        db.query(func.coalesce(func.max(Ball.seq), 0))
                        .filter(Ball.match_id == match_id)
                        .scalar()
                    )
                    self._last_seen_seq[match_id] = int(current_max or 0)
                    continue

                since_seq = self._last_seen_seq[match_id]
                new_balls = (
                    db.query(Ball)
                    .filter(Ball.match_id == match_id, Ball.seq > since_seq)
                    .order_by(Ball.seq.asc())
                    .all()
                )
                for ball in new_balls:
                    events.append((match_id, ball.to_event_dict()))
                    self._last_seen_seq[match_id] = ball.seq
                    if ball.commentary:
                        self._commentary_sent[(match_id, ball.seq)] = ball.commentary

                # Forward recently generated async commentary updates too
                lookback_floor = max(0, self._last_seen_seq[match_id] - 10)
                commented = (
                    db.query(Ball.seq, Ball.commentary)
                    .filter(
                        Ball.match_id == match_id,
                        Ball.seq > lookback_floor,
                        Ball.commentary.isnot(None),
                    )
                    .order_by(Ball.seq.asc())
                    .all()
                )
                for seq, commentary in commented:
                    if not commentary:
                        continue
                    key = (match_id, int(seq))
                    if self._commentary_sent.get(key) != commentary:
                        self._commentary_sent[key] = commentary
                        events.append(
                            (
                                match_id,
                                {
                                    "type": "commentary",
                                    "match_id": match_id,
                                    "seq": int(seq),
                                    "commentary": commentary,
                                },
                            )
                        )

                # Keep commentary cache bounded
                if len(self._commentary_sent) > 200:
                    min_keep = max(0, self._last_seen_seq[match_id] - 50)
                    self._commentary_sent = {
                        k: v for k, v in self._commentary_sent.items() if k[1] >= min_keep
                    }
        finally:
            db.close()

        return events

    async def poll_once(self, manager: ConnectionManager) -> int:
        """Check DB once for new events across active rooms and broadcast them."""
        match_ids = list(manager.connections_by_match().keys())
        if not match_ids:
            return 0
        events = await asyncio.to_thread(self._collect_new_events, match_ids)
        for match_id, payload in events:
            await manager.broadcast_to_match(match_id, payload)
        return len(events)

    async def run_forever(
        self,
        manager: ConnectionManager,
        interval_seconds: float = 1.0,
        stop_event: Optional[asyncio.Event] = None,
    ) -> None:
        safe_interval = max(0.25, float(interval_seconds))
        logger.info(
            "Local DB-to-WebSocket relay started (interval=%.2fs, Redis not configured).",
            safe_interval,
        )
        try:
            while stop_event is None or not stop_event.is_set():
                try:
                    await self.poll_once(manager)
                except Exception as exc:
                    logger.warning("Local DB relay tick error: %s", exc)
                if stop_event is not None:
                    try:
                        await asyncio.wait_for(stop_event.wait(), timeout=safe_interval)
                    except asyncio.TimeoutError:
                        pass
                else:
                    await asyncio.sleep(safe_interval)
        except asyncio.CancelledError:
            pass
        finally:
            logger.info("Local DB-to-WebSocket relay stopped.")


local_db_relay = LocalDatabaseRelay()
