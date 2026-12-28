# Build context: monorepo root (needs bun.lock and packages/).
# Coolify: Base Directory "/" and Dockerfile Location "/apps/web/Dockerfile".
FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages packages
RUN bun install --frozen-lockfile --filter @rigor/web
COPY apps/web apps/web
RUN cd apps/web && bun run build

# Static files only: nginx serves the prerendered pages.
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/build /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
