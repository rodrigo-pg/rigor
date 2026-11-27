# 0004 — Fila e outbox no Postgres

**Estado:** Aceito.

## Contexto

A gravação de um treino e a publicação do evento precisam ser atômicas, sem depender de broker externo no v1.

## Decisão

Inserir o evento na transação da operação. O worker usa `FOR UPDATE SKIP LOCKED`; efeitos no banco e recibos `(event_id, handler)` compartilham a transação. Falhas usam backoff e passam a `dead` após o limite. Jobs independentes aceitam chave de deduplicação enquanto estão pendentes.

## Consequências

Rollbacks não publicam eventos, múltiplos workers não reivindicam a mesma linha e reiniciar um worker libera seus locks. Chamadas externas devem ter idempotência própria; o recibo local não garante execução única fora do Postgres. Evitar I/O externo lento enquanto houver locks na transação de processamento.
