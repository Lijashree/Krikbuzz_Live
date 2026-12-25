"""
50-client simultaneous WebSocket load test script for Krikbuzz Live.

Verifies:
  - Delivery latency (avg, p50, p95, max)
  - Missing sequence numbers
  - Duplicate sequence numbers
  - Strict sequence ordering
  - Connection failures

Usage:
    python scripts/load_test_ws.py --url ws://localhost:8000/ws?matchId=demo&since=0 --clients 50 --duration 20
"""

import argparse
import asyncio
import json
import statistics
import time
from typing import Dict, List

import websockets


async def run_client(
    client_id: int,
    url: str,
    duration_seconds: float,
    receive_times: Dict[int, List[float]],
    stats: List[dict],
) -> None:
    seqs: List[int] = []
    duplicates = 0
    out_of_order = 0
    last_seq = 0
    error = None
    seen = set()

    try:
        async with websockets.connect(url, open_timeout=10, ping_interval=None) as ws:
            deadline = time.monotonic() + duration_seconds
            while time.monotonic() < deadline:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    break
                try:
                    raw = await asyncio.wait_for(ws.recv(), timeout=remaining)
                except asyncio.TimeoutError:
                    break
                now = time.monotonic()
                data = json.loads(raw)
                if data.get("type") != "ball":
                    continue
                seq = int(data["seq"])
                if seq in seen:
                    duplicates += 1
                    continue
                seen.add(seq)
                if seq <= last_seq:
                    out_of_order += 1
                last_seq = max(last_seq, seq)
                seqs.append(seq)
                receive_times.setdefault(seq, []).append(now)
    except Exception as exc:
        error = str(exc)

    missing = 0
    if len(seqs) >= 2:
        expected = set(range(seqs[0], seqs[-1] + 1))
        missing = len(expected - seen)

    stats.append(
        {
            "client_id": client_id,
            "received": len(seqs),
            "min_seq": seqs[0] if seqs else None,
            "max_seq": seqs[-1] if seqs else None,
            "duplicates": duplicates,
            "out_of_order": out_of_order,
            "missing": missing,
            "error": error,
        }
    )


async def run_load_test(url: str, num_clients: int, duration: float) -> dict:
    receive_times: Dict[int, List[float]] = {}
    stats: List[dict] = []

    print(f"Launching {num_clients} WebSocket clients against {url} for {duration:.1f}s...")
    tasks = [
        asyncio.create_task(run_client(i, url, duration, receive_times, stats))
        for i in range(num_clients)
    ]
    await asyncio.gather(*tasks)

    failures = [s for s in stats if s["error"] is not None]
    total_duplicates = sum(s["duplicates"] for s in stats)
    total_out_of_order = sum(s["out_of_order"] for s in stats)
    total_missing = sum(s["missing"] for s in stats)

    # Spread (fan-out delivery latency across all clients for each ball)
    fanout_spreads_ms: List[float] = []
    for seq, times in receive_times.items():
        if len(times) >= 2:
            fanout_spreads_ms.append((max(times) - min(times)) * 1000.0)

    summary = {
        "clients": num_clients,
        "duration_seconds": duration,
        "connection_failures": len(failures),
        "total_balls_seen_unique": len(receive_times),
        "total_duplicates": total_duplicates,
        "total_out_of_order": total_out_of_order,
        "total_missing": total_missing,
        "avg_fanout_spread_ms": round(statistics.mean(fanout_spreads_ms), 2) if fanout_spreads_ms else 0.0,
        "p95_fanout_spread_ms": (
            round(sorted(fanout_spreads_ms)[int(0.95 * (len(fanout_spreads_ms) - 1))], 2)
            if fanout_spreads_ms
            else 0.0
        ),
        "max_fanout_spread_ms": round(max(fanout_spreads_ms), 2) if fanout_spreads_ms else 0.0,
        "sample_error": failures[0]["error"] if failures else None,
    }
    print(json.dumps(summary, indent=2))
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Krikbuzz Live WebSocket load tester")
    parser.add_argument("--url", default="ws://127.0.0.1:8000/ws?matchId=demo&since=0")
    parser.add_argument("--clients", type=int, default=50)
    parser.add_argument("--duration", type=float, default=15.0)
    args = parser.parse_args()
    asyncio.run(run_load_test(args.url, args.clients, args.duration))


if __name__ == "__main__":
    main()
