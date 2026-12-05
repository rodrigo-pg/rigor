# 03 — API (Bun + Elysia, monólito modular)

## Princípios

1. **Módulos por domínio**, coesos e com baixo acoplamento (lista e fronteiras em [04-modulos.md](04-modulos.md)).
2. Cada módulo é dono das suas tabelas. **Nenhum módulo lê ou escreve tabela de outro.**
3. Comunicação entre módulos: **chamada síncrona** ao serviço público (`modules/x/index.ts`) quando precisa de resposta agora; **evento de domínio** (outbox) quando é reação a algo que aconteceu.
4. Regras puras em `packages/domain`; módulos orquestram I/O.
5. A API é a única fonte da verdade para dados, permissões e assinatura.

## Estrutura

```
apps/api/
├─ src/
│  ├─ server.ts                 # cria o app HTTP e chama listen
│  ├─ worker.ts                 # processa jobs, despacha outbox, roda cron interno
│  ├─ app.ts                    # compõe plugins de plataforma + módulos; exporta `type App`
│  ├─ platform/                 # infraestrutura transversal (não é domínio)
│  │  ├─ config/                # env validado
│  │  ├─ db/                    # cliente drizzle, helper de transação, schema agregador
│  │  ├─ auth/                  # plugin Elysia: valida JWT Supabase, injeta `auth.userId`
│  │  ├─ errors/                # AppError, códigos, mapeamento para HTTP
│  │  ├─ http/                  # requestId, logging, rate limit, CORS, idempotência
│  │  ├─ events/                # tipos de evento, publish (outbox), registro de handlers
│  │  ├─ jobs/                  # enqueue, worker loop, retry/backoff, cron
│  │  ├─ storage/               # Supabase Storage: URLs assinadas, buckets, remoção
│  │  ├─ ai/                    # cliente OpenAI, registry de prompts, saída estruturada, custos
│  │  ├─ notifications/         # Expo push, templates i18n
│  │  └─ observability/         # logger, Sentry, métricas
│  └─ modules/
│     ├─ identity/  catalog/  gyms/  programming/  training/  progress/
│     ├─ nutrition/  gamification/  social/  billing/  support/
│     └─ <modulo>/
│        ├─ index.ts            # API pública: `createXModule()` (rotas) + `xService` (funções públicas) + tipos públicos
│        ├─ routes.ts           # Elysia group com rotas e schemas `t.*`
│        ├─ service.ts          # casos de uso (orquestram repo, domain, outros módulos, eventos)
│        ├─ repository.ts       # todo SQL do módulo (Drizzle). Único arquivo que toca as tabelas
│        ├─ schema.ts           # tabelas Drizzle do módulo
│        ├─ dto.ts              # schemas de entrada/saída (TypeBox `t`) e mapeadores
│        ├─ events.ts           # eventos que o módulo publica (tipos) e handlers que ele assina
│        ├─ jobs.ts             # jobs do módulo (se houver)
│        ├─ errors.ts           # códigos de erro do módulo
│        └─ __tests__/          # unit (service com repo fake) e integração (rotas com banco de teste)
├─ drizzle/                     # migrações geradas
├─ seed/                        # exercícios, músculos, equipamentos, estudos, padrões de força, alimentos (TACO)
├─ drizzle.config.ts
└─ Dockerfile
```

### Regra de import (verificada no CI)
- `modules/a/**` só pode importar de `modules/b/index.ts`, nunca de `modules/b/service.ts`, `repository.ts` etc.
- `repository.ts` só é importado pelo `service.ts` do mesmo módulo.
- Ferramenta: regra customizada com `dependency-cruiser` (ou script próprio) rodando em `bun run check`.

## Composição (app.ts)

```ts
export const app = new Elysia()
  .use(observability)      // requestId, logger, Sentry
  .use(errorHandler)       // AppError → { error: { code, message, details } }
  .use(cors)
  .get('/health', () => ({ ok: true }))
  .group('/v1', (v1) => v1
    .use(billingWebhooks)  // rota pública com auth própria (header do RevenueCat)
    .use(authPlugin)       // tudo abaixo exige JWT válido
    .use(identityModule)
    .use(catalogModule)
    .use(gymsModule)
    .use(programmingModule)
    .use(trainingModule)
    .use(progressModule)
    .use(nutritionModule)
    .use(gamificationModule)
    .use(socialModule)
    .use(billingModule)
    .use(supportModule))

export type App = typeof app
```

## Convenções HTTP

- Prefixo `/v1`. JSON em camelCase. Datas ISO 8601 UTC; datas de calendário (`YYYY-MM-DD`) no fuso do usuário (`users.timezone`).
- Pesos em **quilogramas** com até 2 casas (`numeric(6,2)` no banco, `number` na API). Conversão para libras só na interface.
- IDs: UUID v7 gerados no servidor; para comandos offline, o app envia `clientId` (UUID v7) e o servidor usa como chave de idempotência.
- Paginação por cursor: `?cursor=…&limit=…` → `{ items, nextCursor }`.
- Erros: `{ error: { code: 'TRAINING_SESSION_NOT_FOUND', message, details? } }`. Códigos prefixados pelo módulo. Status: 400 validação, 401 sem auth, 402 `BILLING_PREMIUM_REQUIRED` / `BILLING_FREE_QUOTA_EXCEEDED`, 403, 404, 409 conflito, 422 regra de negócio, 429 rate limit.
- O app envia `Accept-Language` com seu idioma. O handler central localiza `message` para os códigos de `platform/error-copy.ts`, respeitando prioridades `q` entre pt, en e es. Novos códigos de `AppError` precisam ter mensagens em en/es nesse catálogo para passar na checagem de tipos. Sem preferência suportada, mantém a mensagem original em pt-BR. O status e o código não mudam; clientes devem decidir pelo código, não pelo texto. Respostas desse handler incluem `Content-Language` e `Cache-Control: no-store`.
- Idempotência: header `Idempotency-Key` aceito em POSTs que criam recursos; comandos de treino usam `clientId` no corpo.
- Validação: schemas `t.*` do Elysia em todas as rotas (corpo, params, query, resposta). OpenAPI gerado com `@elysiajs/swagger` em `/docs` (só fora de produção).
- Rate limit por usuário: geral 120 req/min; endpoints de IA com limites próprios (ver [08-ia.md](08-ia.md)).

## Autenticação no servidor

`platform/auth` (detalhes em [06-auth.md](06-auth.md)):
- Lê `Authorization: Bearer <jwt>`, valida assinatura pelo JWKS do Supabase (cache de chaves), `aud = authenticated`, `exp`.
- Injeta no contexto: `auth.userId`, `auth.isAnonymous`, `auth.email`.
- Guardas: `requireUser` (padrão), `requireRegistered` (bloqueia anônimos), `requirePremium` e `requireWorkoutQuota` (consultam `billingService`).

## Transações

Helper `withTx(async (tx) => …)`. Um caso de uso que grava no banco e publica eventos faz as duas coisas **na mesma transação** (outbox). Serviços públicos aceitam `tx` opcional para participar da transação do chamador quando a orquestração exige atomicidade (ex.: onboarding).

## Eventos de domínio (outbox)

```ts
type DomainEvent<T extends string, P> = { id: string; type: T; occurredAt: string; userId: string; payload: P; version: 1 }
```
- `publish(tx, event)` grava em `outbox_events`.
- O worker lê lotes (`FOR UPDATE SKIP LOCKED`), chama os handlers registrados para o `type` e marca como despachado.
- Handlers **idempotentes**: registram `(event_id, handler)` em `processed_events`; se já existe, ignoram.
- Falha: retry com backoff exponencial (até 8 tentativas), depois `dead` + alerta no Sentry.

Catálogo de eventos em [04-modulos.md](04-modulos.md#catálogo-de-eventos).

## Jobs

- `enqueue(tx, { type, payload, runAt?, dedupeKey? })` grava em `jobs`.
- Usos: chamadas de IA demoradas (resumo do treino, análise de refeição, análise de execução, cardápio), envio de push, geração de retrospectiva, recalcular leitura de progresso.
- Cron interno no worker (lista em cada módulo, resumo em [04-modulos.md](04-modulos.md)).
- Endpoints que disparam IA demorada respondem `202` com o recurso em `status: 'processing'`; o app faz polling leve (React Query `refetchInterval`) até `ready`/`failed`.

## Testes da API

- **Unit:** serviços com repositórios fake em memória; regras de `packages/domain`.
- **Integração:** `app.handle(new Request(...))` contra Postgres de teste (Supabase CLI local ou container `postgres`), migrações aplicadas, transação revertida por teste.
- **Contrato:** o app compila contra `type App`; quebrar tipo quebra o CI.
- **OpenAI:** cliente com adaptador falso em testes; nunca chamar a API real no CI.
