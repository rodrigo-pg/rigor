# AGENTS.md — instruções para o agente de IA que implementa a Rigor

Você está implementando o app **Rigor** (diário de treino com IA). Leia isto antes de qualquer tarefa.

## Ordem de leitura

1. `docs/README.md` — índice e decisões.
2. O arquivo de `docs/` ligado à tarefa (o plano em `docs/12-plano-de-implementacao.md` aponta qual).
   Para qualquer tela: a imagem e o HTML dela em `docs/design/` (índice em `docs/design/README.md`). A tela pronta precisa ficar visualmente igual à imagem.
3. O código existente do módulo que você vai tocar.

## Regras inegociáveis

- **Stack fixa:** Bun + Elysia + Drizzle (API), Expo/React Native + TypeScript (mobile), Supabase (Postgres, Auth, Storage), OpenAI (LLM), RevenueCat (assinaturas). Não troque biblioteca sem registrar uma ADR em `docs/adr/`.
- **TypeScript estrito** em todo o monorepo (`strict: true`, `noUncheckedIndexedAccess: true`). Proibido `any` (use `unknown` + validação).
- **Módulos da API não importam o interior de outros módulos.** Só o `index.ts` público de cada módulo (ver `docs/03-api.md`). Nenhum módulo lê tabela de outro.
- **Carga, séries e calorias nunca são decididas pelo LLM.** O motor determinístico em `packages/domain` decide; o LLM só redige textos, reconhece imagens e escolhe entre opções já válidas.
- **Toda regra de negócio pura vai em `packages/domain`** com testes unitários. Cobertura mínima de 90% nesse pacote.
- **Nada de segredo no app mobile.** Chaves da OpenAI, service role do Supabase e segredo do RevenueCat existem só na API.
- **Dados de saúde são dados sensíveis (LGPD).** Respeite os consentimentos em `docs/11-qualidade-seguranca-lgpd.md`.
- Cada PR: testes passando, `bun run check` (Biome + tsc) limpo, migração Drizzle gerada quando o schema muda, e atualização da doc se o contrato mudou.

## Comandos

```
bun install
bun run dev          # api + mobile
bun run dev:api
bun run dev:mobile
bun run check        # biome + typecheck em todos os pacotes
bun run test         # todos os testes
bun run db:generate  # gera migração a partir do schema Drizzle
bun run db:migrate   # aplica migrações no banco do .env
bun run db:seed      # catálogo de exercícios, equipamentos, estudos
```

## Definição de pronto

Uma tarefa está pronta quando os critérios de aceite dela em `docs/12-plano-de-implementacao.md` passam, há testes cobrindo o caminho feliz e os erros esperados, e a tela correspondente segue o design (tokens de `packages/design-tokens`, textos do tom de voz).
