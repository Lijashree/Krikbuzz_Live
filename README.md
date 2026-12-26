# Krikbuzz Live — Full-Stack Live Cricket Match Centre with AI

A production-quality, real-time cricket match centre featuring live WebSocket ball-by-ball updates, Redis Pub/Sub horizontal scaling, an independent single-writer match simulator, JWT & bcrypt authentication with RBAC, over predictions with atomic scoring, live fan chat with rate limiting and AI moderation, and Google Gemini AI commentary and database-grounded **Ask the Match**.

---

## Features

- **Continuous Live Match Simulator** (`demo`): Fictional clash between **Chennai Strikers** and **Mumbai Warriors**, generating one delivery every 3 seconds with realistic runs, wides, no-balls, byes, leg-byes, wickets, strike rotation, innings transitions, and continuous cycles while keeping `seq` strictly increasing.
- **Gap-Free WebSocket Replay**: `/ws?matchId=demo&since=100` registers before replay, streams all missed deliveries from PostgreSQL, flushes buffered live events with dedup, and maintains heartbeat pings.
- **Authoritative Cricket Math**: Legal deliveries alone advance overs; run rate uses true decimal overs (`legal_balls / 6`, so `1.4` overs = `10/6 = 1.6667`, never `1.4`). Byes/leg-byes exclude bowler runs; run-outs exclude bowler wickets.
- **Redis Pub/Sub & Sliding-Window Rate Limiting**: Cross-instance event broadcast via `krikbuzz:match:{id}` and server-side 5 messages / 10 seconds per user rate limit (HTTP 429).
- **Over Predictions & Leaderboard**: Predictions (`0-5`, `6-10`, `11+`) lock at the first delivery of the target over and enforce uniqueness with DB constraint `(user_id, match_id, innings, over_number)`. Scoring: **10 pts** exact, **3 pts** adjacent, **0 pts** otherwise.
- **Moderated Live Fan Chat**: Authenticated only; AI safety moderation rejects abusive/threatening messages with HTTP 422 without broadcasting.
- **Google Gemini AI (Backend Only)**:
  - Asynchronous single-line ball commentary (never blocks scoreboard updates).
  - Database-grounded **Ask the Match** with deterministic SQL queries and anti-hallucination verification; refuses unsupported questions with `"I don't have enough verified match data to answer that question."`.
  - Verified 3-highlight innings summaries.
- **Authentication & RBAC**: bcrypt password hashing, JWT Bearer tokens, public signup always assigns `fan`, admin bootstrap strictly via environment variables (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- **Modern Dark Sports UI**: Responsive Next.js App Router + TypeScript + Tailwind CSS dashboard with live WebSocket status badge, Recharts runs-per-over chart, tabbed scorecard/commentary/predictions/leaderboard/chat/AI views, and protected admin console.

---

## Project Structure

```text
.
├── backend/
│   ├── alembic/                  # Database migrations (0001_initial_schema.py)
│   ├── app/
│   │   ├── main.py               # FastAPI app entry point & lifespan
│   │   ├── core/                 # Config, bcrypt/JWT security, RBAC deps
│   │   ├── database/             # Engine, sessions, base, idempotent init_db
│   │   ├── models/               # SQLAlchemy models
│   │   ├── schemas/              # Pydantic v2 request/response contracts
│   │   ├── routers/              # REST & WebSocket routers
│   │   ├── services/             # Auth, scoreboard, predictions, chat, stats
│   │   ├── websocket/            # ConnectionManager, Redis Pub/Sub, replay handler
│   │   ├── simulator/            # Teams, stateful engine, leader-locked worker
│   │   ├── ai/                   # Gemini client, commentary, moderation, Ask, summary
│   │   └── tests/                # pytest suite (26 automated tests)
│   ├── scripts/
│   │   └── load_test_ws.py       # 50-client simultaneous WebSocket load tester
│   ├── Dockerfile
│   ├── start.sh
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── app/                      # Next.js App Router pages
│   ├── components/               # Live cricket dashboard UI components
│   ├── context/                  # AuthContext
│   ├── hooks/                    # useMatchSocket (reconnect + replay + dedup)
│   ├── services/                 # Typed Fetch API clients
│   ├── types/                    # Shared TypeScript interfaces
│   ├── Dockerfile
│   ├── vercel.json
│   └── .env.example
├── docs/
│   └── ARCHITECTURE.md           # Architecture diagram & scaling (50 -> 100k users)
├── docker-compose.yml
└── .gitignore
```

---

## Environment Setup

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```env
ENVIRONMENT=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/krikbuzz
REDIS_URL=redis://localhost:6379/0
JWT_SECRET_KEY=replace-with-a-long-random-secret
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
FRONTEND_URL=http://localhost:3000
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-strong-password
DEMO_MATCH_ID=demo
SIMULATOR_INTERVAL_SECONDS=3.0
SIMULATOR_OVERS_PER_INNINGS=20
# Leave blank for auto mode (embedded in development when REDIS_URL is unset; false with Redis/prod)
SIMULATOR_ENABLED_IN_API=
```

### Frontend (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

> Never put `GEMINI_API_KEY`, `DATABASE_URL`, or `JWT_SECRET_KEY` in frontend environment variables.

---

## Running Locally

### Option A: Docker Compose (Recommended — includes PostgreSQL & Redis)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`

### Option B: Manual Local Run (Without Redis — Recommended 2-Terminal Setup)

When `ENVIRONMENT=development` and `REDIS_URL` is **not** configured, the simulator runs automatically inside the FastAPI process so ball events reach connected WebSockets immediately without Redis. **Do not start a separate worker terminal in this mode.**

1. **Terminal 1 — Backend API + Embedded Simulator**
   ```bash
   cd backend
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. **Terminal 2 — Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

> **If you want to run the separate worker locally:**
> - **With Redis** (matches production): set `REDIS_URL=redis://localhost:6379/0` (and optionally `SIMULATOR_ENABLED_IN_API=false`), then run `python -m app.simulator.worker` in a third terminal.
> - **Without Redis**: set `SIMULATOR_ENABLED_IN_API=false` in Terminal 1; a lightweight local DB-to-WebSocket relay automatically forwards newly persisted deliveries to active browser connections (every `1s`).
> - Note: The leader lock prevents duplicate simulators from running simultaneously against the same database.

---

## Test Logins & Roles

- **Fan Account (Self-Service Signup)**:
  - Open `/signup` (or call `POST /api/auth/signup`) with any name, email, and 8+ character password.
  - Public signup **always** assigns `role: "fan"`.
  - Example local test payload:
    ```json
    {
      "name": "Test Fan",
      "email": "fan@example.com",
      "password": "password123"
    }
    ```
- **Admin Account (Environment-Bootstrapped)**:
  - Admin credentials are never hardcoded in the repository. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` (locally) or in your Render Web Service environment variables.
  - On startup, `bootstrap_admin_from_env()` creates or promotes that account to `role: "admin"` so you can log in at `/login` and access `/admin` and `POST /api/matches/demo/simulate`.

---

## Feature Status

| Feature | Status | Notes |
|---------|--------|-------|
| Live Cricket Scoreboard | Implemented | Authoritative PostgreSQL calculations (`1.4` overs = `10/6`), instant WS updates |
| Ball-by-Ball Commentary | Implemented | Continuous feed + async Gemini single-line commentary with factual fallback |
| WebSocket Real-Time & Replay | Implemented | `/ws?matchId=demo&since=seq`, gap-free buffer handoff, exponential backoff |
| Continuous Match Simulator | Implemented | `demo` match (`Chennai Strikers` vs `Mumbai Warriors`), 3s cadence, leader lock |
| User Auth & RBAC | Implemented | `bcrypt` hashing, `PyJWT` Bearer tokens, `fan` vs `admin` enforcement |
| Over Predictions & Leaderboard | Implemented | `0-5`, `6-10`, `11+` buckets, ball-1 lock, atomic `10`/`3`/`0` scoring |
| Live Fan Chat | Implemented | Authenticated room, Redis `5 msgs / 10s` rate limit (`429`), AI moderation (`422`) |
| Ask the Match (AI) | Implemented | Deterministic SQL stats + Gemini phrasing + numeric verification & refusal |
| Innings Summary (AI) | Implemented | 3 verified highlights persisted per innings/cycle |
| Admin Control Console | Implemented | `/admin` UI + `POST /api/matches/{id}/simulate` (`start`, `pause`, `step`, `reset`) |
| Stadium Video & Imagery UI | Implemented | Looping MP4/WebM hero video with WebP fallback + compressed WebP ground photos |

---

## AI Usage Log

### AI Inside the Application (Google Gemini via `google-genai` SDK)
- **Async Ball Commentary** (`backend/app/ai/commentary_service.py`): Runs off the critical path after each ball is persisted and broadcast. Receives only verified ball JSON; falls back to deterministic commentary if Gemini times out or fails.
- **Ask the Match** (`backend/app/ai/ask_match_service.py`): Uses deterministic SQL/ORM queries (`match_stats_service.py`) to compute verified stats first, passes only verified JSON to Gemini for natural-language formatting, and checks every number in the output against the verified payload. Out-of-scope questions return `"I don't have enough verified match data to answer that question."`.
- **Chat Moderation** (`backend/app/ai/moderation_service.py`): Combines fast regex guardrails with Gemini safety classification to block abusive or threatening messages (`HTTP 422`) before persistence or broadcast.
- **Innings Summaries** (`backend/app/ai/summary_service.py`): Summarizes verified innings totals into 3 highlights.

### AI Assistance During Development
- Used AI coding assistance for scaffolding the FastAPI/Next.js monorepo, Alembic migrations, `pytest` test suite, WebSocket load-test script, green editorial UI redesign, and documentation review. All API contracts, database constraints, test suites, and production builds were verified locally and via automated checks.

---

## API Contracts

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | Public | Returns `{"status": "ok"}` |
| `POST` | `/api/auth/signup` | Public | Registers a `fan` user; returns `{token, user}` |
| `POST` | `/api/auth/login` | Public | Authenticates user; returns `{token, user}` |
| `GET` | `/api/auth/me` | Bearer | Returns authenticated user |
| `GET` | `/api/matches` | Public | Returns available matches with live summary |
| `GET` | `/api/matches/{id}` | Public | Full scoreboard, scorecard, summaries, recent balls |
| `GET` | `/api/matches/{id}/balls?since=100` | Public | Returns `{"balls": [...]}` where `seq > since` |
| `POST` | `/api/matches/{id}/predictions` | Bearer | Submits `{innings, over, bucket}` (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/{id}/leaderboard` | Public | Ranked leaderboard with points & exact/adjacent counts |
| `GET` | `/api/matches/{id}/chat` | Public | Recent approved fan chat messages |
| `POST` | `/api/matches/{id}/chat` | Bearer | Sends moderated chat (422 abusive, 429 rate limit) |
| `POST` | `/api/matches/{id}/ask` | Public | DB-grounded AI Q&A returning `{"answer": "..."}` |
| `POST` | `/api/matches/{id}/simulate` | Admin | Safe control (`start`, `pause`, `step`, `reset`, `status`) |
| `GET` | `/api/admin/status` | Admin | System health, Redis/Gemini status, active WS count |
| `WS` | `/ws?matchId=demo&since=100` | Public | Replay missed balls then stream live events |

### Example Requests

```bash
# Signup
curl -X POST http://localhost:8000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"user@example.com","password":"password123"}'

# Prediction
curl -X POST http://localhost:8000/api/matches/demo/predictions \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"innings":1,"over":2,"bucket":"6-10"}'

# Ask the Match
curl -X POST http://localhost:8000/api/matches/demo/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Who is the top scorer?"}'
```

---

## Testing & Verification

### Automated Backend Tests
```bash
cd backend
.venv/Scripts/python -m pytest -v app/tests   # Linux/macOS: .venv/bin/python
```
Covers auth/RBAC, duplicate signup, hashed passwords, scoreboard math (legal vs illegal deliveries, `1.4` overs = `10/6`), WebSocket replay/broadcast/reconnect, prediction locking/scoring/idempotency, chat rate limiting (429) & moderation (422), and AI commentary/Ask/summary.

### 50-Client WebSocket Load Test
Start the API and simulator worker, then run:
```bash
cd backend
python scripts/load_test_ws.py --url "ws://127.0.0.1:8000/ws?matchId=demo&since=0" --clients 50 --duration 20
```
Measures fan-out spread latency (`avg`, `p95`, `max`), connection failures, duplicates, out-of-order deliveries, and missing sequence numbers.

---

## Deployment

### Backend (Render — Manual Services)
Create the following services manually in the Render Dashboard connected to this GitHub repo (all in the same region, e.g., `Oregon`):
1. **Render PostgreSQL** (`krikbuzz-live-db`, Free plan).
2. **Render Key Value / Redis** (`krikbuzz-live-redis`, Free plan).
3. **Web Service** (`krikbuzz-live-api`, Python 3, Root Directory: `backend`, Build: `pip install --upgrade pip && pip install -r requirements.txt`, Start: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`, Health Check: `/api/health`).
4. **Background Worker** (`krikbuzz-live-simulator`, Python 3, Root Directory: `backend`, Build: `pip install --upgrade pip && pip install -r requirements.txt`, Start: `python -m app.simulator.worker`). *(Note: Render requires at least the Starter paid plan for background workers.)*
5. Configure environment variables (`ENVIRONMENT=production`, `PYTHON_VERSION=3.11.11`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `FRONTEND_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_MATCH_ID=demo`, `SIMULATOR_ENABLED_IN_API=false`).

### Frontend (Vercel)
1. Import the GitHub repository in Vercel with **Root Directory** set to `frontend`.
2. Set environment variables:
   - `NEXT_PUBLIC_API_URL=https://<your-render-api>.onrender.com`
   - `NEXT_PUBLIC_WS_URL=wss://<your-render-api>.onrender.com`
3. Deploy.

---

## Scaling Notes

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture diagram, reconnect race-condition prevention algorithm, and scaling strategy from 50 to 100,000+ concurrent viewers.

## Limitations & Future Enhancements

- Current demo runs a single continuous match (`demo`); multi-match creation UI can be added via an admin CRUD endpoint.
- For 100k+ concurrent viewers, replace the FastAPI WebSocket fan-out tier with a dedicated edge WebSocket gateway backed by Redis Cluster / Kafka.
- Add end-to-end Playwright tests and refresh-token rotation for long-lived mobile sessions.
