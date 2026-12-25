"""WebSocket connection manager with gap-free replay-to-live handoff and sequence dedup."""

import asyncio
import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Set

from fastapi import WebSocket

logger = logging.getLogger(__name__)


@dataclass(eq=False)
class ClientConnection:
    websocket: WebSocket
    match_id: str
    last_sent_seq: int = 0
    replaying: bool = True
    buffer: List[Dict[str, Any]] = field(default_factory=list)
    send_lock: asyncio.Lock = field(default_factory=asyncio.Lock)


class ConnectionManager:
    """Tracks local WebSocket clients grouped by match_id."""

    def __init__(self) -> None:
        self._rooms: Dict[str, Set[ClientConnection]] = {}
        self._lock = asyncio.Lock()

    async def register_for_replay(
        self,
        websocket: WebSocket,
        match_id: str,
        initial_since: int,
    ) -> ClientConnection:
        """
        Register client BEFORE querying DB replay so live events arriving during
        replay are buffered instead of dropped.
        """
        conn = ClientConnection(
            websocket=websocket,
            match_id=match_id,
            last_sent_seq=max(0, initial_since),
            replaying=True,
        )
        async with self._lock:
            self._rooms.setdefault(match_id, set()).add(conn)
        return conn

    async def unregister(self, conn: ClientConnection) -> None:
        async with self._lock:
            room = self._rooms.get(conn.match_id)
            if room is not None:
                room.discard(conn)
                if not room:
                    self._rooms.pop(conn.match_id, None)

    async def send_ball_event(self, conn: ClientConnection, payload: Dict[str, Any]) -> bool:
        """Send a ball event respecting monotonic sequence deduplication."""
        seq = int(payload.get("seq", 0))
        if seq <= conn.last_sent_seq:
            return True
        ok = await self._safe_send(conn, payload)
        if ok:
            conn.last_sent_seq = seq
        return ok

    async def finish_replay_and_flush(self, conn: ClientConnection, fetch_missing_fn) -> bool:
        """
        Atomically drain any buffered events captured while DB replay ran,
        backfilling any sequence gap from PostgreSQL before entering live mode.
        """
        while True:
            async with self._lock:
                if not conn.buffer:
                    conn.replaying = False
                    return True
                pending = conn.buffer
                conn.buffer = []

            ball_events = [e for e in pending if e.get("type") == "ball"]
            other_events = [e for e in pending if e.get("type") != "ball"]

            ball_events.sort(key=lambda e: int(e.get("seq", 0)))

            if ball_events:
                first_buffered_seq = int(ball_events[0].get("seq", 0))
                if first_buffered_seq > conn.last_sent_seq + 1:
                    missed = await asyncio.to_thread(
                        fetch_missing_fn,
                        conn.match_id,
                        conn.last_sent_seq,
                        first_buffered_seq,
                    )
                    for m in missed:
                        if not await self.send_ball_event(conn, m):
                            return False

            for evt in ball_events:
                if not await self.send_ball_event(conn, evt):
                    return False

            for evt in other_events:
                if not await self._safe_send(conn, evt):
                    return False

    async def broadcast_to_match(self, match_id: str, payload: Dict[str, Any]) -> None:
        """Broadcast an event received from Redis Pub/Sub (or local bus) to all match clients."""
        async with self._lock:
            clients = list(self._rooms.get(match_id, ()))

        if not clients:
            return

        event_type = payload.get("type")
        stale: List[ClientConnection] = []

        for conn in clients:
            if conn.replaying:
                async with self._lock:
                    if conn.replaying:
                        conn.buffer.append(payload)
                        continue

            if event_type == "ball":
                ok = await self.send_ball_event(conn, payload)
            else:
                ok = await self._safe_send(conn, payload)

            if not ok:
                stale.append(conn)

        for conn in stale:
            await self.unregister(conn)

    async def _safe_send(self, conn: ClientConnection, payload: Dict[str, Any]) -> bool:
        try:
            async with conn.send_lock:
                await conn.websocket.send_json(payload)
            return True
        except Exception:
            return False

    def total_connections(self) -> int:
        return sum(len(s) for s in self._rooms.values())

    def connections_by_match(self) -> Dict[str, int]:
        return {m: len(s) for m, s in self._rooms.items()}


ws_manager = ConnectionManager()
