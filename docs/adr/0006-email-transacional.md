# 0006 — E-mail transacional via Resend

**Estado:** Aceito (provedor sujeito a troca antes do lançamento).

## Contexto

`12-plano-de-implementacao.md` pede e-mail ao concluir a exportação de dados, e o item "domínio e e-mail transacional" está entre os pedidos externos. A stack não define provedor.

## Decisão

A API envia e-mail por uma interface `Mailer` (`platform/email.ts`) com adaptador HTTP para o Resend (`RESEND_API_KEY`, `EMAIL_FROM`), sem SDK. O envio é um job próprio (`account.export_email`, com chave de deduplicação), separado da geração do arquivo, e usa `Idempotency-Key` = `export:<id>` no provedor. O endereço vem do Supabase Auth (service role) apenas no momento do envio e não é gravado nem registrado em log. A mensagem não contém link: o arquivo só é baixado dentro do app autenticado.

## Consequências

Sem as variáveis, o job termina sem enviar e o push continua sendo o aviso. Contas anônimas não recebem e-mail. Trocar de provedor exige só outro adaptador de `Mailer`. Pendente: domínio verificado (SPF/DKIM) e homologação de entrega real.
