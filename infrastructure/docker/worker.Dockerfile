# Build context = repo root. LiveKit Agents worker (openvapi-worker). Outbound only.
FROM python:3.12-slim

RUN pip install --no-cache-dir uv

WORKDIR /app

# Every uv workspace member must be present for `uv sync` to resolve the
# workspace — apps/api included, even though the worker doesn't import it.
COPY pyproject.toml uv.lock ./
COPY apps/worker apps/worker
COPY apps/api apps/api
COPY packages/database packages/database
COPY services services

# ponytail: --frozen pins to committed uv.lock; --no-dev drops lint/test deps.
RUN uv sync --package openvapi-worker --frozen --no-dev

# No EXPOSE: the worker dials out to LiveKit + providers, serves nothing.
# `start` = production mode (vs `dev` hot-reload); the LiveKit CLI requires a subcommand.
CMD ["uv", "run", "--package", "openvapi-worker", "python", "-m", "openvapi_worker", "start"]
