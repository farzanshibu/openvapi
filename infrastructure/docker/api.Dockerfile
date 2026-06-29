# Build context = repo root. FastAPI control plane (openvapi-api).
FROM python:3.12-slim

# curl for the healthcheck; uv for dependency resolution.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir uv

WORKDIR /app

# Workspace manifests first (cache layer), then every uv workspace member —
# `uv sync` reads all members listed in [tool.uv.workspace], so apps/worker must
# be present even though the API doesn't import it.
COPY pyproject.toml uv.lock ./
COPY apps/api apps/api
COPY apps/worker apps/worker
COPY packages/database packages/database
COPY services services

# ponytail: --no-dev skips ruff etc.; --frozen pins to the committed uv.lock.
RUN uv sync --package openvapi-api --frozen --no-dev

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:8000/health || exit 1

CMD ["uv", "run", "--package", "openvapi-api", "uvicorn", "openvapi_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
