# 0003 — Contrato da API por Eden Treaty

**Estado:** Aceito.

## Contexto

A API e o Expo evoluem no mesmo monorepo; interfaces duplicadas viram fontes de divergência.

## Decisão

Consumir tipos derivados de `App` no cliente Eden Treaty. Validar entradas no servidor com schemas Elysia. Documentar rotas e manter Swagger fora de produção.

## Consequências

O typecheck do mobile detecta mudanças incompatíveis no monorepo. Publicações desacopladas ainda exigem compatibilidade com versões já instaladas; tipos compartilhados não substituem validação nem migração de contrato. O app importa somente o tipo da API, sem código servidor no bundle.
