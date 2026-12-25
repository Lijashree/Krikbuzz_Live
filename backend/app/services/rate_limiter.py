"""Sliding-window rate limiter backed by Redis with safe in-memory fallback."""

import logging
import threading
import time
import uuid
from collections import defaultdict, deque
from typing import Deque, Dict, Optional, Tuple

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class RateLimiter:
    """Enforces max_requests per window_seconds per key (Redis ZSET or local deque)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._local_windows: Dict[str, Deque[float]] = defaultdict(deque)
        self._redis_client = None
        self._redis_checked = False

    def _get_redis(self):
        if self._redis_checked:
            return self._redis_client
        self._redis_checked = True
        settings = get_settings()
        if not settings.redis_url:
            return None
        try:
            import redis

            client = redis.Redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_connect_timeout=1.5,
                socket_timeout=1.5,
            )
            client.ping()
            self._redis_client = client
            logger.info("Rate limiter connected to Redis")
        except Exception as exc:
            logger.warning("Redis unavailable for rate limiter (%s); using in-memory fallback", exc)
            self._redis_client = None
        return self._redis_client

    def reset_local(self) -> None:
        """Clear local rate limit buckets (for unit tests)."""
        with self._lock:
            self._local_windows.clear()

    def check_and_record(
        self,
        key: str,
        max_requests: int,
        window_seconds: int,
    ) -> Tuple[bool, int]:
        """
        Check if key is within rate limit and record the hit if allowed.
        Returns (allowed, retry_after_seconds).
        """
        now = time.time()
        redis_client = self._get_redis()
        if redis_client is not None:
            try:
                redis_key = f"krikbuzz:rl:{key}"
                window_start = now - window_seconds
                pipe = redis_client.pipeline()
                pipe.zremrangebyscore(redis_key, 0, window_start)
                pipe.zcard(redis_key)
                _, current_count = pipe.execute()

                if int(current_count) >= max_requests:
                    oldest = redis_client.zrange(redis_key, 0, 0, withscores=True)
                    retry_after = window_seconds
                    if oldest:
                        retry_after = max(1, int(window_seconds - (now - oldest[0][1])) + 1)
                    return False, retry_after

                member = f"{now}:{uuid.uuid4().hex[:8]}"
                pipe = redis_client.pipeline()
                pipe.zadd(redis_key, {member: now})
                pipe.expire(redis_key, window_seconds + 2)
                pipe.execute()
                return True, 0
            except Exception as exc:
                logger.warning("Redis rate limiter error (%s); falling back to memory", exc)
                self._redis_client = None
                self._redis_checked = False

        with self._lock:
            q = self._local_windows[key]
            cutoff = now - window_seconds
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - q[0])) + 1)
                return False, retry_after
            q.append(now)
            return True, 0


rate_limiter = RateLimiter()
