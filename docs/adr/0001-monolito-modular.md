# 0001 — Monólito modular com Elysia em Bun

**Estado:** Aceito.

## Contexto

Onboarding, treino, assinatura e progresso compartilham transações e mudam juntos no v1.

## Decisão

Manter um monólito Elysia/Bun com módulos que expõem apenas seus `index.ts`. Usar chamada explícita ao serviço público para respostas síncronas e outbox para reações assíncronas. Mesma imagem, processos separados para HTTP e worker.

## Consequências

Deploy e migrações têm uma cadência. Módulos não acessam tabelas privadas uns dos outros; a checagem de imports roda no CI. O worker escala separadamente e depende do Postgres compartilhado.
