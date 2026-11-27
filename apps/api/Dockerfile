FROM oven/bun:1.4.5 AS dependencies
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages packages
RUN bun install --frozen-lockfile --production --filter @rigor/api

FROM dependencies
COPY apps/api apps/api
ENV NODE_ENV=production
USER bun
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["bun", "src/server.ts"]
