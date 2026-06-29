# openvapi

Open-source, VAPI-like platform for real-time voice AI agents: build agents that
talk over LiveKit with pluggable STT/LLM/TTS, RAG knowledge bases, tool calling,
and a multi-tenant dashboard. This repo is the **monorepo scaffold** — the whole
thing installs and boots (API serves its full route surface, dashboard loads,
worker connects to LiveKit), while the AI pipelines are typed `# ponytail:` stubs.

## Architecture

```
                 ┌──────────────┐
   browser  ───► │  dashboard   │  Next.js (App Router, standalone)
                 └──────┬───────┘
                        │ REST (@openvapi/sdk)
                 ┌──────▼───────┐        ┌───────────────┐
                 │     api      │ ─────► │   Postgres    │  SQLAlchemy/Alembic
                 │  (FastAPI)   │        └───────────────┘
                 └──┬────────┬──┘        ┌───────────────┐
        Celery jobs │        │ tokens    │     Redis     │  broker / cache
                 ┌──▼──┐  ┌──▼───────┐   └───────────────┘
                 │worker│  │ LiveKit  │   ┌───────────────┐
                 │(LK   │◄─┤  (rooms) │   │    Qdrant     │  vectors (RAG)
                 │agents)│ └──────────┘   └───────────────┘
                 └──┬───┘                 ┌───────────────┐
        STT/LLM/TTS │                     │  S3 / MinIO   │  recordings/docs
                    ▼                     └───────────────┘
        Deepgram · OpenAI · ElevenLabs
```

Backing services are **cloud by default** (LiveKit Cloud, managed Postgres/Qdrant/Redis,
real S3). Local equivalents are opt-in via a docker-compose `local` profile.

## Prerequisites

- Node >= 20, pnpm 11.9
- Python 3.12, [uv](https://docs.astral.sh/uv/)
- Docker (only for the optional local profile)

## Boot sequence

```bash
git clone <repo> && cd openvapi
make install                  # pnpm install + uv sync
cp .env.example .env          # then fill in OPENAI_API_KEY, LIVEKIT_*, etc.
```

**Cloud path** (managed backing services — point `.env` at them, then):

```bash
make migrate                  # alembic upgrade head
make dev                      # dashboard :3000 + api :8000 + worker
```

**Local path** (offline backing services via compose):

```bash
cp .env.local.example .env.local   # overlays the 5 service URLs to compose names
make up-local                      # apps + postgres/qdrant/redis/minio/livekit
make migrate                       # apply schema to the local Postgres
```

## Definition of done

- [ ] `make install` — pnpm and uv both resolve (neither claims the other's `packages/*`).
- [ ] `uv run --package openvapi-api uvicorn openvapi_api.main:app` — `GET /health` 200, OpenAPI lists all routes.
- [ ] `python -m openvapi_worker` imports and reaches `cli.run_app` (clean exit without creds is fine).
- [ ] `pnpm -r typecheck && pnpm -r build` green; dashboard renders at `:3000`.
- [ ] `make up-local` — postgres/qdrant/redis/minio/livekit report **healthy**; `make migrate` succeeds; `curl :8000/health` 200; worker logs LiveKit connect.
- [ ] Every AI pipeline body is an explicit `# ponytail:` stub (no real STT/LLM/TTS/RAG calls yet).

## Plan

Full scope, conventions, and the deferred-work ledger:
`~/.claude/plans/ultrathink-product-requirements-document-drifting-narwhal.md`
