# 07 — Pagamentos (RevenueCat)

## Produtos

| Item | Valor |
| --- | --- |
| Entitlement | `premium` (único) |
| Offering padrão | `default` com pacotes `$rc_annual` e `$rc_monthly` |
| Produtos | `rigor_premium_annual` (teste grátis de 7 dias), `rigor_premium_monthly` |
| Preços | definidos nas lojas por país (Brasil em reais). Valores ainda em aberto |
| Lojas | App Store (assinaturas auto-renováveis, grupo único) e Google Play (base plans + oferta de teste) |

Experimentos de preço/paywall: usar Offerings/Experiments do RevenueCat sem mudar código (o app sempre pede `getOfferings()`).

## Identidade

- `appUserID` do RevenueCat **= `users.id`** do Supabase.
- No onboarding, a compra acontece **antes** da conta: o SDK roda com o ID anônimo do RevenueCat (`$RCAnonymousID`). Logo depois a pessoa cria a conta; o `Purchases.logIn(userId)` a partir do ID anônimo junta a compra ao usuário e o app chama `POST /v1/billing/sync`. Enquanto a conta não existe, a API não vê a assinatura (a cota continua valendo), por isso o app trava em "Criar conta" até concluir. Dentro do app (usuário registrado), compras sempre acontecem com o `logIn` feito.
- Após `claim` (06), billing chama a API do RevenueCat para conferir aliases se houver compra anterior em outro ID (caso raro: restauração).

## Cota de treinos grátis

- Regra: concluir **3** treinos sem assinatura; **5** se a região de cobrança for América do Sul (`AR, BO, BR, CL, CO, EC, GY, PY, PE, SR, UY, VE`).
- **Região de cobrança:** país da loja (storefront do App Store / país da conta do Play), obtido no app por módulo nativo leve da loja; fallback: região do aparelho (`expo-localization`). Enviado em `POST /v1/billing/region` **uma vez** no registro; o servidor grava `region_locked_at` e ignora mudanças futuras (evita burlar a cota trocando a região).
- Contagem: `training.session_completed` com `counts_for_quota=true` incrementa `free_quotas.used` se o usuário não é premium.
- Bloqueio: `POST /v1/training/sessions` chama `billingService.assertCanStartWorkout(userId)`:
  - premium ativo → ok;
  - `used < limit` → ok (a sessão é marcada `counts_for_quota=true`);
  - senão → `402 BILLING_FREE_QUOTA_EXCEEDED` → app abre o paywall.
- Aviso "Último treino grátis": quando `limit - used == 1`, `GET /v1/training/today` retorna `quotaWarning: { remaining: 1 }`.
- Sessões abandonadas não consomem cota.

## Fluxo de compra (app)

```
Paywall abre → Purchases.getOfferings() → mostra pacotes (preço localizado do SDK)
  └─ Usuário escolhe → Purchases.purchasePackage(pkg)
       ├─ sucesso → POST /v1/billing/sync → API lê o subscriber no RevenueCat e atualiza `entitlements`
       │            → GET /v1/billing/status premium=true → tela "Assinatura ativa"
       ├─ cancelado pelo usuário → fecha sem erro
       └─ erro → mensagem do tom de voz + opção "Restaurar compras"
"Restaurar compras" → Purchases.restorePurchases() → POST /v1/billing/sync
```
O app também escuta `addCustomerInfoUpdateListener` para refletir renovações/expirações em tempo real, mas **só libera recursos com base no `/billing/status`**.

## Webhook (fonte da verdade do servidor)

`POST /v1/billing/webhooks/revenuecat`
1. Confere `Authorization` == `REVENUECAT_WEBHOOK_AUTH` (comparação em tempo constante). Senão 401.
2. Grava em `billing_events` com `id = event.id` (conflito → já recebido → responde 200).
3. Enfileira job `billing.process_event` e responde **200 rápido**.
4. O job **não confia no payload** para o estado final: chama `GET /v1/subscribers/{app_user_id}` (API REST do RevenueCat, chave secreta) e grava o estado de `entitlements.premium` (ativo, expira em, renovação, período de teste, problema de cobrança, loja).
5. Se mudou, publica `billing.entitlement_changed`.

Eventos tratados (todos levam ao passo 4): `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION`, `UNCANCELLATION`, `NON_RENEWING_PURCHASE`, `EXPIRATION`, `BILLING_ISSUE`, `PRODUCT_CHANGE`, `SUBSCRIPTION_PAUSED`, `TRANSFER`, `TEMPORARY_ENTITLEMENT_GRANT`. `TEST` só loga.

Comportamentos:
- `BILLING_ISSUE` em período de carência da loja → continua premium; app mostra faixa "Problema no pagamento. Atualize na loja."
- `CANCELLATION` → continua premium até `expires_at`; `will_renew=false`.
- `EXPIRATION` → premium=false; treinos voltam a exigir assinatura (a cota grátis já usada não volta).
- `TRANSFER` → recalcula os dois usuários envolvidos.

## Guardas de acesso

| Recurso | Regra |
| --- | --- |
| Iniciar treino | `assertCanStartWorkout` |
| Análise de execução, foto de refeição, cardápio, retrospectiva, iniciar plano de criador | `requirePremium` (402 `BILLING_PREMIUM_REQUIRED`) |
| Histórico, progresso básico, biblioteca, vídeos, suporte, exportar/excluir dados, social | livre (registrado) |

## Status para o app

`GET /v1/billing/status`
```json
{
  "premium": true,
  "trial": true,
  "expiresAt": "2026-12-03T14:00:00Z",
  "willRenew": true,
  "billingIssue": false,
  "store": "app_store",
  "productId": "rigor_premium_annual",
  "freeQuota": { "limit": 5, "used": 5, "remaining": 0 },
  "manageUrl": "https://apps.apple.com/account/subscriptions"
}
```

## Testes
- Sandbox das duas lojas + RevenueCat sandbox no staging.
- Testes de integração do webhook com payloads gravados (fixtures) e cliente RevenueCat falso.
- Teste E2E Maestro: comprar mensal no sandbox, ver "Assinatura ativa", iniciar 6º treino.
