# 01 — Arquitetura

## Visão geral

```
┌──────────────────────┐      HTTPS (Eden Treaty, JWT Supabase)      ┌───────────────────────────┐
│  apps/mobile (Expo)  │ ──────────────────────────────────────────▶ │  apps/api (Bun + Elysia)  │
│  React Native + TS   │                                             │  monólito modular          │
│                      │ ◀── Supabase Auth (login, sessão)            │  ├─ HTTP server            │
│  RevenueCat SDK      │ ◀── Supabase Storage (upload/download        │  └─ worker (jobs/eventos)  │
│  HealthKit / HC      │      por URL assinada emitida pela API)     └──────┬─────────┬──────────┘
└──────────┬───────────┘                                                    │         │
           │ compras                                                        │         │
           ▼                                                                ▼         ▼
     App Store / Play ──▶ RevenueCat ── webhook ──▶ API          Supabase Postgres   OpenAI
                                                                 (Drizzle)           (Responses API)
```

- **Uma única API** (monólito modular). Mesma imagem roda dois processos: `server` (HTTP) e `worker` (fila de jobs e despacho de eventos).
- **O app nunca acessa tabelas do Supabase diretamente.** Supabase no app = Auth + upload/download por URL assinada.
- **Tipos ponta a ponta** com Eden Treaty: o app importa `type App` da API.

## Monorepo

```
rigor/
├─ AGENTS.md
├─ package.json              # workspaces, scripts raiz
├─ turbo.json
├─ biome.json
├─ bunfig.toml
├─ .github/workflows/        # ci.yml, api-deploy.yml, mobile-eas.yml
├─ docs/                     # esta especificação + docs/adr/
├─ apps/
│  ├─ mobile/                # Expo (ver 02-mobile.md)
│  └─ api/                   # Bun + Elysia (ver 03-api.md)
└─ packages/
   ├─ domain/                # regras puras: progressão, e1RM, anilhas, prontidão, força, nutrição, XP
   ├─ design-tokens/         # tokens do design system Rigor (cores, tipografia, espaço, raios)
   ├─ i18n/                  # catálogos pt-BR/en/es e helpers de formatação (kg, vírgula decimal)
   ├─ shared-types/          # enums e tipos de domínio compartilhados (Goal, Effort, MuscleGroup…)
   └─ config/                # tsconfig base, presets
```

Regras:
- `packages/domain` **não depende de nada** além de TypeScript (sem I/O, sem datas do sistema — receba `now` por parâmetro).
- `apps/mobile` pode importar `packages/*` e **apenas o tipo** `App` de `apps/api` (`import type`). Configurar Metro para monorepo (watchFolders + nodeModulesPaths).
- `apps/api` pode importar `packages/domain`, `packages/shared-types`, `packages/i18n` (para textos de push/e-mail).

### Scripts raiz (package.json)
`dev`, `dev:api`, `dev:mobile`, `check` (biome + `tsc -b`), `test`, `db:generate`, `db:migrate`, `db:seed`, `db:studio`.

## Ambientes

| Ambiente | Supabase | API | App | RevenueCat |
| --- | --- | --- | --- | --- |
| local | Supabase CLI local (`supabase start`) | `bun --watch` | Expo dev client | projeto sandbox |
| staging | projeto `rigor-staging` | deploy automático da `main` | build EAS `preview` (TestFlight interno / Play internal) | sandbox |
| production | projeto `rigor-prod` (região São Paulo) | deploy por tag `api-v*` | build EAS `production` | produção |

### Variáveis de ambiente da API
```
NODE_ENV, PORT
DATABASE_URL                 # pooler do Supabase (modo transaction) para o server
DATABASE_URL_DIRECT          # conexão direta, só para migrações
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY    # só para Storage admin e Auth admin (exclusão de conta)
SUPABASE_JWKS_URL            # {SUPABASE_URL}/auth/v1/.well-known/jwks.json
SUPABASE_JWT_SECRET          # fallback se o projeto usar chave simétrica legada
OPENAI_API_KEY
OPENAI_MODEL_TEXT            # ex.: modelo de texto padrão
OPENAI_MODEL_VISION          # modelo com visão (refeição, faixa de peso)
OPENAI_MODEL_FAST            # modelo barato para classificações curtas
REVENUECAT_SECRET_API_KEY
REVENUECAT_WEBHOOK_AUTH      # valor esperado no header Authorization do webhook
APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, APPLE_SERVICES_ID   # revogação Sign in with Apple
EXPO_ACCESS_TOKEN            # push
SENTRY_DSN
POSTHOG_KEY
```
Validadas na inicialização com um schema (falha rápida se faltar algo). Nunca ler `process.env` fora de `platform/config`.

### Variáveis do app (públicas, `EXPO_PUBLIC_*`)
`API_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `REVENUECAT_IOS_KEY`, `REVENUECAT_ANDROID_KEY`, `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `SENTRY_DSN`, `POSTHOG_KEY`.

## Infraestrutura

- **Site (`apps/web`):** SvelteKit estático (privacidade, termos, suporte, exclusão de conta), nginx em container, domínio `userigor.xyz`. Ver ADR 0008.
- **API:** container `oven/bun` (Dockerfile multi-stage em `apps/api`). Dois serviços com a mesma imagem: `server` (`bun run src/server.ts`) e `worker` (`bun run src/worker.ts`). Região São Paulo. Health check `GET /health`.
- **Banco:** Postgres do Supabase. Drizzle com driver `postgres` (postgres.js) apontando para o pooler em modo transaction com `prepare: false`. Migrações com `drizzle-kit` usando `DATABASE_URL_DIRECT`.
- **RLS:** habilitada em **todas** as tabelas do schema `public` **sem políticas** para `anon`/`authenticated` (tudo negado ao cliente). A API conecta como usuário de banco próprio (`rigor_api`) com permissões de tabela; nunca expor esse acesso ao app.
- **Storage:** buckets privados (ver [05-dados.md](05-dados.md#storage)). Uploads via `createSignedUploadUrl` pela API; downloads via URL assinada de curta duração. Mídia pública de exercícios em bucket público atrás de CDN.
- **Jobs e eventos:** tabelas `jobs` e `outbox_events` no próprio Postgres, consumidas pelo `worker` com `SELECT … FOR UPDATE SKIP LOCKED`. Sem dependência externa de fila.
- **Agendamentos:** o worker roda tarefas recorrentes (cron interno): fechar sessões abandonadas, check-in de lesão, ajuste semanal de nutrição, retrospectiva mensal, ranking de desafios, lembretes de treino.
- **Push:** Expo Push Service.
- **Observabilidade:** Sentry (app e API), logs estruturados JSON (pino-compatível) com `requestId` e `userId`, PostHog para analytics de produto.

## ADRs

Toda decisão que altere esta arquitetura vira `docs/adr/NNNN-titulo.md` (contexto, decisão, consequências). Já registrar no M0:
- 0001 Monólito modular com Elysia em Bun
- 0002 Supabase Auth com validação de JWT na API
- 0003 Eden Treaty como contrato
- 0004 Fila e outbox no Postgres
- 0005 Motor de treino determinístico; LLM só para linguagem e visão
