COMPOSE := docker compose -f infrastructure/docker/docker-compose.yml

.PHONY: help install dev up up-local down migrate seed lint typecheck build clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

install: ## Install JS + Python deps (pnpm + uv)
	pnpm install
	uv sync

dev: ## Run dashboard+api+worker+celery locally against cloud .env (backgrounded)
	uv run --package openvapi-api uvicorn openvapi_api.main:app --reload --port $${API_PORT:-8000} &
	uv run --package openvapi-worker python -m openvapi_worker dev &
	uv run --package openvapi-api celery -A openvapi_api.tasks.celery_app:celery_app worker --loglevel=info &
	pnpm --filter dashboard dev

up: ## Run app containers against cloud env (.env)
	$(COMPOSE) up --build

up-local: ## Run apps + local backing services (postgres/qdrant/redis/minio/livekit)
	$(COMPOSE) --profile local --env-file .env.local up --build

down: ## Stop everything and drop local volumes
	$(COMPOSE) --profile local down -v

migrate: ## Apply DB migrations (alembic upgrade head)
	uv run --package openvapi-db alembic -c packages/database/alembic.ini upgrade head

seed: ## Seed dev data
	uv run --package openvapi-db python -m openvapi_db.seed   # creates demo org/user/agent/kb (idempotent)

lint: ## Lint JS + Python
	pnpm -r lint
	uv run ruff check .

typecheck: ## Typecheck TS (tsc) + Python (mypy)
	pnpm -r typecheck
	uv run mypy apps/api apps/worker services packages/database

build: ## Build all JS + Python packages
	pnpm -r build
	uv build --all-packages

clean: ## Remove build artifacts and caches
	rm -rf node_modules .turbo dist build .next
	find . -type d -name __pycache__ -prune -exec rm -rf {} +
	find . -type d -name .ruff_cache -prune -exec rm -rf {} +
	rm -rf .venv
