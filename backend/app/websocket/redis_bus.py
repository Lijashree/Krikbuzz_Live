"""Redis Pub/Sub event bus for horizontal scaling across multiple API instances."""

import asyncio
import json
import logging
from typing import Any, Callable, Coroutine, Dict, Optional

from app.core.config import get_settings

logger = logging.getLogger(__name__)

CHANNEL_PREFIX = "krikbuzz:match:"


class EventBus:
    """
    Publishes and subscribes to match events via Redis Pub/Sub.
    When REDIS_URL is unset or unreachable, operates via an in-process async hub
    so single-process local development and automated tests work cleanly.
    """

    def __init__(self) -> None:
        self._redis_pub = None
        self._redis_sub = None
        self._subscriber_task: Optional[asyncio.Task] = None
        self._on_message: Optional[Callable[[str, Dict[str, Any]], Coroutine[Any, Any, None]]] = None
        self._redis_connected: bool = False
        self._started: bool = False

    @property
    def is_redis_connected(self) -> bool:
        return self._redis_connected

    async def start(
        self,
        on_message: Callable[[str, Dict[str, Any]], Coroutine[Any, Any, None]],
    ) -> None:
        self._on_message = on_message
        if self._started:
            return
        self._started = True

        settings = get_settings()
        if not settings.redis_url:
            logger.info("REDIS_URL not configured; EventBus running in local in-process mode.")
            return

        try:
            import redis.asyncio as aioredis

            self._redis_pub = aioredis.from_url(settings.redis_url, decode_responses=True)
            await self._redis_pub.ping()
            self._redis_sub = aioredis.from_url(settings.redis_url, decode_responses=True)
            self._redis_connected = True
            self._subscriber_task = asyncio.create_task(self._listen_loop())
            logger.info("EventBus connected to Redis Pub/Sub.")
        except Exception as exc:
            logger.warning("Redis Pub/Sub unavailable (%s); using local in-process mode.", exc)
            self._redis_connected = False
            self._redis_pub = None
            self._redis_sub = None

    async def stop(self) -> None:
        self._started = False
        if self._subscriber_task is not None:
            self._subscriber_task.cancel()
            try:
                await self._subscriber_task
            except asyncio.CancelledError:
                pass
            self._subscriber_task = None
        if self._redis_sub is not None:
            try:
                await self._redis_sub.close()
            except Exception:
                pass
            self._redis_sub = None
        if self._redis_pub is not None:
            try:
                await self._redis_pub.close()
            except Exception:
                pass
            self._redis_pub = None
        self._redis_connected = False

    async def _listen_loop(self) -> None:
        while self._started and self._redis_sub is not None:
            pubsub = self._redis_sub.pubsub()
            try:
                await pubsub.psubscribe(f"{CHANNEL_PREFIX}*")
                self._redis_connected = True
                async for message in pubsub.listen():
                    if not self._started:
                        break
                    if message.get("type") != "pmessage":
                        continue
                    channel = str(message.get("channel", ""))
                    raw = message.get("data")
                    if not raw or not channel.startswith(CHANNEL_PREFIX):
                        continue
                    match_id = channel[len(CHANNEL_PREFIX):]
                    try:
                        payload = json.loads(raw)
                    except json.JSONDecodeError:
                        continue
                    if self._on_message is not None:
                        await self._on_message(match_id, payload)
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("Redis Pub/Sub listener error: %s; retrying in 2s", exc)
                # Clear redis_connected only while waiting to reconnect
                self._redis_connected = False
                await asyncio.sleep(2.0)
            finally:
                try:
                    await pubsub.close()
                except Exception:
                    pass

    async def publish(self, match_id: str, payload: Dict[str, Any]) -> None:
        """Publish an event to Redis channel (or deliver directly in local mode)."""
        if self._redis_connected and self._redis_pub is not None:
            try:
                channel = f"{CHANNEL_PREFIX}{match_id}"
                await self._redis_pub.publish(channel, json.dumps(payload))
                return
            except Exception as exc:
                logger.warning("Redis publish failed (%s); delivering locally", exc)
                self._redis_connected = False
        elif self._redis_pub is not None:
            # Attempt transparent recovery if Redis came back online
            try:
                await self._redis_pub.ping()
                channel = f"{CHANNEL_PREFIX}{match_id}"
                await self._redis_pub.publish(channel, json.dumps(payload))
                self._redis_connected = True
                return
            except Exception:
                pass

        if self._on_message is not None:
            await self._on_message(match_id, payload)


_sync_redis_client = None
_sync_redis_url: Optional[str] = None


def publish_event_sync(match_id: str, payload: Dict[str, Any]) -> bool:
    """
    Synchronous Redis publisher used by the standalone simulator worker process.
    Reuses a persistent Redis client and returns True if published, False otherwise.
    """
    global _sync_redis_client, _sync_redis_url
    settings = get_settings()
    if not settings.redis_url:
        return False
    try:
        import redis

        if _sync_redis_client is None or _sync_redis_url != settings.redis_url:
            _sync_redis_client = redis.Redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_connect_timeout=2.0,
                socket_timeout=2.0,
            )
            _sync_redis_url = settings.redis_url
        _sync_redis_client.publish(f"{CHANNEL_PREFIX}{match_id}", json.dumps(payload))
        return True
    except Exception as exc:
        logger.warning("Sync Redis publish failed for match '%s': %s", match_id, exc)
        _sync_redis_client = None
        return False


event_bus = EventBus()
