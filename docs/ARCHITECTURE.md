# Krikbuzz Live — Architecture, Data Model & Trade-offs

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

---

## 2. Data Model (PostgreSQL + SQLAlchemy + Alembic)

```mermaid
erDiagram
  users ||--o{ predictions : places
  users ||--o{ chat_messages : writes
  matches ||--|| simulator_states : tracks
  matches ||--o{ balls : records
  matches ||--o{ predictions : has
  matches ||--o{ chat_messages : hosts
  matches ||--o{ innings_summaries : generates

  users {
    int id PK
    string name
    string email UK
    string hashed_password
    string role "fan | admin"
    datetime created_at
  }

  matches {
    string id PK
    string name
    string team_a
    string team_b
    string status "scheduled | live | paused | completed"
    int current_innings "1 | 2"
    int total_overs
    datetime created_at
  }

  simulator_states {
    int id PK
    string match_id FK,UK
    boolean running
    int cycle_number
    int cycle_start_seq
    string worker_id
    datetime last_heartbeat
    text state_json
    datetime updated_at
  }

  balls {
    int id PK
    string match_id FK
    int seq "UNIQUE(match_id, seq)"
    int innings
    int over_number
    int ball_number
    string batting_team
    string striker
    string non_striker
    string bowler
    int batter_runs
    int extra_runs
    int total_runs
    string extra_type "wide | no_ball | bye | leg_bye | null"
    boolean wicket
    string wicket_type
    string dismissed_player
    boolean is_legal
    text commentary
    datetime created_at
  }

  predictions {
    int id PK
    int user_id FK
    string match_id FK
    int innings
    int over_number
    string bucket "0-5 | 6-10 | 11+"
    int points
    string status "pending | scored"
    datetime created_at
  }

  chat_messages {
    int id PK
    int user_id FK
    string match_id FK
    string text
    string moderation_status "approved | rejected | pending"
    datetime created_at
  }

  innings_summaries {
    int id PK
    string match_id FK
    int cycle_number
    int innings
    string batting_team
    int total_runs
    int wickets
    string overs_notation
    float run_rate
    text highlights_json
    datetime created_at
  }
```

### Key Integrity Constraints
- **`balls`**: `UNIQUE(match_id, seq)` prevents duplicate sequence numbers even under concurrent retries; `CHECK` constraints enforce `seq > 0`, `innings IN (1, 2)`, non-negative runs, and valid `extra_type` / `wicket_type` enums.
- **`predictions`**: `UNIQUE(user_id, match_id, innings, over_number)` prevents duplicate predictions per user per over at the database level; `CHECK(bucket IN ('0-5', '6-10', '11+'))`.
- **`users`**: `UNIQUE(email)` and `CHECK(role IN ('fan', 'admin'))`.
- **`innings_summaries`**: `UNIQUE(match_id, innings, cycle_number)` ensures idempotent summary storage across continuous demo cycles.

---

## 3. Gap-Free Reconnect Synchronization

When a client reconnects with `/ws?matchId=demo&since=101`:

1. The server accepts the socket and **registers it in `replaying=True` mode BEFORE querying PostgreSQL**.
2. Any live balls published from Redis during the replay query are appended to the connection's in-memory `buffer` instead of being dropped.
3. PostgreSQL returns all deliveries with `seq > 101 ORDER BY seq ASC`. They are sent sequentially while advancing `last_sent_seq`.
4. The server flushes `buffer` sorted by `seq`, dropping any `seq <= last_sent_seq` (dedup). If a gap exists between `last_sent_seq` and the first buffered ball, the server performs a targeted backfill query (`seq > last_sent_seq AND seq < first_buffered_seq`) from PostgreSQL.
5. Only when `buffer` is drained does the socket flip to `replaying=False` (live streaming mode).

On the frontend, `useMatchSocket.ts` tracks `lastSeqRef`, deduplicates repeats, detects any sequence gap and automatically backfills via `GET /api/matches/{id}/balls?since=<lastSeq>`, and reconnects with exponential backoff.

---

## 4. Architectural Trade-offs

| Decision | Chosen Approach | Alternative Considered | Rationale & Trade-off |
|----------|-----------------|------------------------|-----------------------|
| **Simulator Deployment Mode** | Standalone leader-locked worker (`python -m app.simulator.worker`) + Redis Pub/Sub in production; optional embedded mode (`SIMULATOR_ENABLED_IN_API=true`) for single-instance/free-tier hosting | Always embedded inside API, or always separate paid worker | Decoupled worker + Redis scales cleanly across multiple API instances. Supporting `SIMULATOR_ENABLED_IN_API=true` with `pg_try_advisory_lock` allows \$0/mo free-tier single-instance evaluation without sacrificing single-writer safety. |
| **Ask the Match AI Grounding** | Deterministic SQL/ORM stats (`match_stats_service.py`) + Gemini phrasing + numeric verification | LLM-generated SQL (Text-to-SQL) or pure prompt-based RAG | Eliminates SQL injection risk and numeric hallucination. Trade-off: supports a defined set of cricket statistical intents and explicitly refuses unsupported questions rather than guessing. |
| **AI Ball Commentary Latency** | Persist & broadcast ball immediately; generate Gemini commentary asynchronously in a background task and emit a separate `commentary` WS event | Wait for Gemini response before broadcasting the ball | Keeps live scoreboard delivery sub-second regardless of LLM latency or outages; requires the UI to merge `commentary` updates onto existing ball cards by `seq`. |
| **Rate Limiting & Event Bus Fallback** | Redis ZSET sliding window + Redis Pub/Sub primary, with automatic in-process fallback when `REDIS_URL` is unset | Hard failure if Redis is absent | Enables zero-dependency local development and unit testing while preserving distributed enforcement in production when Redis is connected. |
| **Database Schema vs. Cycle Resets** | Keep `seq` monotonically increasing forever across continuous `demo` cycles using `cycle_start_seq` | Truncate `balls` table when a match ends | Preserves full audit history and guarantees reconnecting clients never see `seq` reset backward. |

---

## 5. Scaling From 50 to 100,000 Connected Users

- **50–1,000 users**: Single FastAPI Uvicorn instance + single simulator worker + Redis Pub/Sub + PostgreSQL comfortably delivers sub-100ms fan-out latency.
- **10,000 users**: Horizontally scale FastAPI to multiple pods behind a WebSocket-capable load balancer (NGINX / Envoy / Cloudflare). Every pod subscribes to `krikbuzz:match:*` on Redis Pub/Sub and only delivers to its locally connected sockets.
- **100,000+ users**:
  - Dedicated WebSocket gateway tier (e.g., Go / Rust / Envoy / managed Pub/Sub edge) offloading idle socket memory.
  - Redis Cluster or sharded Pub/Sub channels per match partition (`match:{id}:balls`, `match:{id}:chat`).
  - PostgreSQL read replicas for `/balls` replay queries, scoreboard aggregation, and leaderboard reads, with PgBouncer connection pooling.
  - CDN / edge caching for short-TTL match snapshots (`Cache-Control: public, max-age=1`).
  - Separate async job queue (Celery / RQ / Kafka) for AI commentary and moderation bursts so Gemini latency never affects delivery fan-out.
