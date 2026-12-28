# Build context: raiz do monorepo (precisa de bun.lock e packages/).
# Coolify: Base Directory "/" e Dockerfile Location "/apps/api/Dockerfile".
FROM oven/bun:1.4.5 AS dependencies
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages packages
RUN bun install --frozen-lockfile --production --filter @rigor/api

FROM dependencies
COPY apps/api apps/api
ENV NODE_ENV=production
# Mesma imagem para os dois serviços: RIGOR_PROCESS=server (padrão) ou worker.
ENV RIGOR_PROCESS=server
USER bun
WORKDIR /app/apps/api
EXPOSE 3000
# Sem curl na imagem: o próprio Bun consulta /health. O worker não expõe porta.
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD test "$RIGOR_PROCESS" = worker || bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# O server aplica as migrações pendentes da própria imagem antes de subir
# (o pre-deployment do Coolify roda no container antigo, sem as migrações
# novas). Se a migração falhar, o container não sobe e a versão anterior fica.
CMD ["sh", "-c", "case \"$RIGOR_PROCESS\" in server) bun src/migrate.ts && exec bun src/server.ts;; worker) exec bun src/worker.ts;; *) echo \"RIGOR_PROCESS inválido: $RIGOR_PROCESS\" >&2; exit 1;; esac"]
