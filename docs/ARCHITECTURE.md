# Krikbuzz Live — Architecture & Scaling Guide

## 1. System Topology

```mermaid
flowchart LR
  subgraph Client["Clients (Browser / Mobile)"]
    UI["Next.js App Router\n(Vercel HTTPS/WSS)"]
  end

  subgraph Backend["FastAPI Cluster (Render)"]
    API1["API Instance 1\n(WebSockets + REST)"]
    API2["API Instance N\n(WebSockets + REST)"]
    SIM["Simulator Worker\n(Leader-Locked)"]
  end

  subgraph Data["Stateful Infrastructure"]
    PG[("PostgreSQL\nAuthoritative Source")]
    RD[("Redis\nPub/Sub + Rate Limits")]
  end

  AI["Google Gemini API\n(Backend Only)"]

  UI -- "HTTPS REST" --> API1
  UI -- "WSS /ws?matchId=demo&since=seq" --> API1
  UI -. "WSS" .-> API2
  SIM -- "Persist ball + seq" --> PG
  SIM -- "Publish event" --> RD
  SIM -- "Async commentary / summary" --> AI
  API1 -- "Read/Write" --> PG
  API1 <-- "Subscribe krikbuzz:match:*" --> RD
  API2 <-- "Subscribe krikbuzz:match:*" --> RD
  API1 -- "Chat moderation / Ask formatting" --> AI
```

## 2. Gap-Free Reconnect Synchronization

When a client reconnects with `/ws?matchId=demo&since=101`:

1. The server accepts the socket and **registers it in `replaying=True` mode BEFORE querying PostgreSQL**.
2. Any live balls published from Redis during the replay query are appended to the connection's in-memory `buffer` instead of being dropped.
3. PostgreSQL returns all deliveries with `seq > 101 ORDER BY seq ASC`. They are sent sequentially while advancing `last_sent_seq`.
4. The server flushes `buffer` sorted by `seq`, dropping any `seq <= last_sent_seq` (dedup). If a gap exists between `last_sent_seq` and the first buffered ball, the server performs a targeted backfill query (`seq > last_sent_seq AND seq < first_buffered_seq`) from PostgreSQL.
5. Only when `buffer` is drained does the socket flip to `replaying=False` (live streaming mode).

On the frontend, `useMatchSocket.ts` tracks `lastSeqRef`, deduplicates repeats, detects any sequence gap and automatically backfills via `GET /api/matches/{id}/balls?since=<lastSeq>`, and reconnects with exponential backoff.

## 3. Scaling From 50 to 100,000 Connected Users

- **50–1,000 users**: Single FastAPI Uvicorn instance + single simulator worker + Redis Pub/Sub + PostgreSQL comfortably delivers sub-100ms fan-out latency.
- **10,000 users**: Horizontally scale FastAPI to multiple pods behind a WebSocket-capable load balancer (NGINX / Envoy / Cloudflare). Every pod subscribes to `krikbuzz:match:*` on Redis Pub/Sub and only delivers to its locally connected sockets.
- **100,000+ users**:
  - Dedicated WebSocket gateway tier (e.g., Go / Rust / Envoy / managed Pub/Sub edge) offloading idle socket memory.
  - Redis Cluster or sharded Pub/Sub channels per match partition (`match:{id}:balls`, `match:{id}:chat`).
  - PostgreSQL read replicas for `/balls` replay queries, scoreboard aggregation, and leaderboard reads, with PgBouncer connection pooling.
  - CDN / edge caching for short-TTL match snapshots (`Cache-Control: public, max-age=1`).
  - Separate async job queue (Celery / RQ / Kafka) for AI commentary and moderation bursts so Gemini latency never affects delivery fan-out.
