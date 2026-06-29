# Build context = repo root. Next.js dashboard, multi-stage, standalone output.
# ponytail: assumes next.config has output:'standalone' (set in apps/dashboard).

FROM node:22-slim AS builder
RUN corepack enable
WORKDIR /app

# Workspace manifests for a cache-friendly, deterministic install.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/dashboard apps/dashboard
COPY packages/ui packages/ui
COPY packages/sdk packages/sdk
COPY packages/auth packages/auth

RUN pnpm install --frozen-lockfile
RUN pnpm --filter dashboard build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

# Next standalone bundles its own minimal node_modules + server.js.
COPY --from=builder /app/apps/dashboard/.next/standalone ./
COPY --from=builder /app/apps/dashboard/.next/static ./apps/dashboard/.next/static
COPY --from=builder /app/apps/dashboard/public ./apps/dashboard/public

EXPOSE 3000
CMD ["node", "apps/dashboard/server.js"]
