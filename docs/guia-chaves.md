# Guia de chaves e credenciais

Como obter cada chave que a API e o app usam, por ambiente. Os nomes das variáveis são os mesmos de `apps/api/.env.example`, `apps/api/src/platform/config.ts` e `apps/mobile/.env.example`.

> **Regra de ouro:** tudo que começa com `EXPO_PUBLIC_` vai dentro do app e **é público**. Segredos (service role, OpenAI, RevenueCat secret, Apple `.p8`, Resend, Expo token) existem **só na API/worker**. Nunca coloque segredo em variável `EXPO_PUBLIC_*`.

## 0. Ambientes

| Ambiente | Supabase | API/worker | App (EAS) | RevenueCat | Lojas |
| --- | --- | --- | --- | --- | --- |
| **local** | projeto de dev ou `supabase start` | `bun run dev:api` | dev client (`development`) ou prévia local sem chaves | sandbox | — |
| **staging** | projeto `rigor-staging` | deploy da `main` | perfil EAS `preview` (TestFlight interno / Play teste interno) | mesmo projeto, compras sandbox | contas de teste |
| **production** | projeto `rigor-prod` (região São Paulo) | deploy por tag `api-v*` | perfil EAS `production` | mesmo projeto, compras reais | lojas públicas |

Recomendação geral: **um recurso separado por ambiente** sempre que o provedor deixar (Supabase, OpenAI project, Sentry environment, PostHog project, Resend domain/key, Expo token). Quando o provedor amarra ao app (Apple, Google, RevenueCat), use o **mesmo** cadastro e separe pelo tipo de compra/build.

Sem nenhuma chave no app (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` vazias), ele roda em **prévia local** isolada: útil para design e smoke, não para homologar.

---

## 1. Supabase (banco, Auth, Storage) — **obrigatório**

Crie **dois projetos**: `rigor-staging` e `rigor-prod` (região `South America (São Paulo)`). Para cada um:

1. **Project Settings → API**
   - `Project URL` → API `SUPABASE_URL` e app `EXPO_PUBLIC_SUPABASE_URL`.
   - `anon` / `publishable` key → app `EXPO_PUBLIC_SUPABASE_ANON_KEY` (pública).
   - `service_role` / `secret` key → API `SUPABASE_SERVICE_ROLE_KEY` (**segredo**; habilita Storage, exclusão de conta e e-mail da exportação).
   - `SUPABASE_JWKS_URL` não precisa ser definida (padrão `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`). Só defina `SUPABASE_JWT_SECRET` se o projeto ainda usa chave JWT simétrica legada (Settings → JWT Keys).
2. **Project Settings → Database → Connection string**
   - `Transaction pooler` (porta 6543) → `DATABASE_URL` (server e worker).
   - `Direct connection` (porta 5432) → `DATABASE_URL_DIRECT` (só migrações).
   - Substitua `[YOUR-PASSWORD]` pela senha do banco (Reset database password se não tiver).
3. **Authentication → Sign In / Providers**
   - Habilite **Anonymous sign-ins**.
   - Habilite **Email** com OTP (código de 6 dígitos) e ajuste o template para mostrar `{{ .Token }}`.
   - **Apple** e **Google**: ver seções 4 e 5.
   - **URL Configuration → Redirect URLs:** opcional hoje. O app entra por código de 6 dígitos (`verifyOtp`) e login nativo, sem link de retorno. Só cadastre `rigor://auth-callback` se um dia usar link mágico ou OAuth pelo navegador. O importante é o template de e-mail mostrar `{{ .Token }}`; senão o usuário recebe um link em vez do código.
4. **Banco e buckets:** com `DATABASE_URL_DIRECT` no `.env`, rode na raiz:
   ```
   bun run db:migrate   # cria tabelas, RLS e buckets privados (progress-photos, social-media, meal-photos, exports)
   bun run db:seed      # catálogo de exercícios, TACO, estudos
   ```
   Confira em Storage que os quatro buckets existem e estão **privados**.
5. **SMTP do Auth (produção):** Authentication → Emails → SMTP Settings. O SMTP padrão do Supabase tem limite baixo de envio; em produção, use o mesmo provedor da seção 9.

| Variável | staging | production |
| --- | --- | --- |
| `SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_URL` | URL do `rigor-staging` | URL do `rigor-prod` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | anon do staging | anon do prod |
| `SUPABASE_SERVICE_ROLE_KEY` | service role do staging | service role do prod |
| `DATABASE_URL` / `DATABASE_URL_DIRECT` | do staging | do prod |

---

## 2. URL da API e CORS

- `EXPO_PUBLIC_API_URL` (app): URL pública da API do ambiente, por exemplo `https://api-staging.seudominio.com` e `https://api.seudominio.com`. Sem barra no final.
- `CORS_ORIGINS` (API): origens web permitidas, separadas por vírgula. O app nativo não precisa; deixe só o que for web (por exemplo, `http://localhost:8081` em local).
- `NODE_ENV=production` em staging e produção; `PORT` conforme o host.

---

## 3. Expo / EAS (build e push) — **obrigatório para aparelho**

O projeto já está ligado: owner `rodrigo_rodrigues`, projectId `f3255cdb-e1a8-4682-91d0-514820938ffa` (`apps/mobile/app.config.ts`).

1. **Variáveis do app por ambiente:** em expo.dev → projeto `rigor` → **Environment variables**, crie as variáveis `EXPO_PUBLIC_*` nos ambientes `preview` (= staging) e `production`, com visibilidade **Plain text** ou **Sensitive** (são públicas de qualquer forma). Depois associe cada perfil de `eas.json` ao ambiente (`"environment": "preview"` / `"production"`), ou use `eas env:pull`.
   - Defina também `EXPO_PUBLIC_APP_ENV=staging` ou `production` (marca eventos do Sentry/PostHog).
2. **Push (`EXPO_ACCESS_TOKEN`, API/worker):** expo.dev → Account settings → **Access tokens** → Create token (nome `rigor-worker-staging` / `rigor-worker-prod`). Na API: `PUSH_ENABLED=true` e `EXPO_ACCESS_TOKEN=<token>`.
   - Opcional, mas recomendado: Project settings → **Push notifications → Enhanced security** ligado (exige o token).
3. **Credenciais nativas de push:**
   - iOS: `eas credentials -p ios` → crie/aceite a **Push Notifications Key (APNs .p8)** gerenciada pelo EAS.
   - Android: crie um projeto no Firebase, adicione o app Android `app.rigor.mobile`, baixe o `google-services.json` e, em Firebase → Project settings → Service accounts, gere a chave JSON da **FCM V1** e envie com `eas credentials -p android` → Google Service Account → FCM V1.
4. **Builds:** `bunx eas-cli build --platform ios --profile preview` (staging) e `--profile production`.

---

## 4. Sign in with Apple — **obrigatório no iOS** (há login com Google)

Pré-requisito: conta **Apple Developer Program** paga e App ID `app.rigor.mobile` com a capability **Sign In with Apple** (o EAS cria o App ID na primeira build se você deixar).

1. **Supabase → Authentication → Providers → Apple:** habilite e coloque em *Client IDs* o bundle id `app.rigor.mobile`. Para o login nativo não é preciso Services ID nem segredo no Supabase.
2. **Chave para revogação (API):** developer.apple.com → Certificates, IDs & Profiles → **Keys** → `+` → marque **Sign in with Apple** → Configure → escolha o App ID `app.rigor.mobile` → Register → **baixe o `.p8`** (só é possível uma vez).
   - `APPLE_KEY_ID` = Key ID mostrado na chave.
   - `APPLE_TEAM_ID` = Team ID (canto superior direito / Membership).
   - `APPLE_CLIENT_ID` = `app.rigor.mobile`.
   - `APPLE_PRIVATE_KEY` = conteúdo do `.p8` em uma linha, trocando quebras por `\n` (a API converte de volta).
   - `APPLE_CREDENTIAL_KEY` = 32 bytes aleatórios em base64, usados para cifrar o refresh token: `openssl rand -base64 32`. **Diferente por ambiente** e nunca troque depois de em uso (os tokens gravados deixam de abrir).
3. Staging e produção usam o mesmo App ID e podem usar a mesma `.p8`; gere `APPLE_CREDENTIAL_KEY` separada para cada um.

---

## 5. Google Sign-In

1. console.cloud.google.com → crie o projeto `Rigor` (ou use o do Firebase) → **APIs & Services → OAuth consent screen**: tipo External, nome, e-mail de suporte, domínio, links de privacidade e termos. Publique quando for para produção.
2. **Credentials → Create credentials → OAuth client ID**, três clientes:
   - **Web application** → o Client ID vai em `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (é a audiência do idToken).
   - **iOS** (bundle `app.rigor.mobile`) → Client ID em `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; o *iOS URL scheme* (`com.googleusercontent.apps.…`) em `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME`.
   - **Android** (package `app.rigor.mobile`) com o **SHA-1** do certificado de assinatura. Pegue com `eas credentials -p android` (SHA-1 do keystore do EAS). Se publicar pela Play com *App signing by Google Play*, crie **outro** cliente Android com o SHA-1 que a Play Console mostra em App integrity.
3. **Supabase → Providers → Google:** habilite; em *Client IDs* coloque os IDs Web, iOS e Android separados por vírgula; *Client Secret* do cliente Web. Se o login nativo no iOS falhar por nonce, ligue **Skip nonce check** (ver `docs/06-auth.md`).
4. Mesmo projeto Google para staging e produção; só os Redirect/Client IDs do Supabase mudam por projeto.

---

## 6. RevenueCat (assinatura) — **obrigatório para cobrar**

1. app.revenuecat.com → crie o projeto `Rigor` com os apps **App Store** (`app.rigor.mobile`) e **Play Store** (`app.rigor.mobile`).
   - App Store: em App Store Connect → Users and Access → Integrations → **In-App Purchase** key (`.p8`) e App-Specific Shared Secret; cole no RevenueCat.
   - Play: conta de serviço do Google Cloud com acesso à Play Console (Financial data/Manage orders), JSON colado no RevenueCat.
2. Crie os produtos nas lojas (mensal/anual) e no RevenueCat:
   - **Entitlement com identificador `premium`** (padrão). Se usar outro identificador, defina `REVENUECAT_ENTITLEMENT` na API e no worker. Os dois produtos precisam estar **anexados** a esse entitlement. Quando a API não acha o entitlement, o log mostra `revenuecat_entitlement_missing expected=… found=…`.
   - Uma **Offering** atual com os pacotes.
3. **Chaves:**
   - Project settings → API keys → **Public app-specific** (iOS `appl_…`, Android `goog_…`) → `EXPO_PUBLIC_REVENUECAT_IOS_KEY` e `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
   - **Secret API key** (v1, `sk_…`) → API `REVENUECAT_SECRET_API_KEY`.
4. **Webhook:** Integrations → Webhooks → URL `https://<api>/v1/billing/webhooks/revenuecat`, *Authorization header* com um valor longo aleatório (`Bearer $(openssl rand -hex 32)`); o mesmo valor exato vai em `REVENUECAT_WEBHOOK_AUTH`. Crie **um webhook por ambiente** (URL de staging e de produção) e filtre o de staging para *Sandbox* e o de produção para *Production*.
5. `BILLING_ENFORCE_QUOTA=true` só depois de testar compra e restauração no sandbox.

O mesmo projeto e as mesmas chaves públicas servem para staging e produção; a separação é sandbox × produção pela própria loja.

---

## 7. OpenAI (resumo, foto de refeição, leitura de máquina, cardápio, moderação)

1. platform.openai.com → **Projects** → crie `rigor-staging` e `rigor-prod` (limites e custos separados).
2. Em cada projeto: **API keys → Create** (permissão restrita às APIs Responses e Moderations) → `OPENAI_API_KEY`.
3. **Limits:** defina orçamento mensal do projeto. No app, o teto por usuário vem de `AI_MONTHLY_BUDGET_USD_PER_USER`.
4. Modelos (preencha com os modelos escolhidos e confira na página de preços):
   - `OPENAI_MODEL_TEXT` (resumo e cardápio), `OPENAI_MODEL_VISION` (foto de refeição e máquina), `OPENAI_MODEL_MODERATION` (padrão `omni-moderation-latest`).
   - `AI_PRICE_INPUT_USD_PER_MTOK` e `AI_PRICE_OUTPUT_USD_PER_MTOK`: preço por milhão de tokens do modelo usado, para registrar custo.
5. Antes de liberar, rode as evals em `apps/api/evals` com a chave de staging.

---

## 8. Sentry (erros) e PostHog (analytics)

**Sentry**
1. sentry.io → crie a organização e dois projetos: `rigor-api` (Bun/Node) e `rigor-mobile` (React Native).
2. DSN do `rigor-api` → API `SENTRY_DSN`; DSN do `rigor-mobile` → app `EXPO_PUBLIC_SENTRY_DSN`. O ambiente é separado por `NODE_ENV`/`EXPO_PUBLIC_APP_ENV`, não precisa de DSN diferente.
3. Source maps nas builds: Settings → Auth Tokens → crie token com `project:releases` e `org:read` e cadastre como **secret do EAS**: `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` (não são `EXPO_PUBLIC_`).

**PostHog**
1. posthog.com (região US ou EU) → um projeto por ambiente (`Rigor staging`, `Rigor prod`).
2. Project settings → **Project API key** (`phc_…`, pública) → `EXPO_PUBLIC_POSTHOG_KEY`; `EXPO_PUBLIC_POSTHOG_HOST` = `https://us.i.posthog.com` ou `https://eu.i.posthog.com`.

---

## 9. E-mail transacional (Resend) — exportação de dados

1. resend.com → **Domains → Add domain** (use um subdomínio, ex.: `mail.seudominio.com`) → crie os registros **SPF, DKIM** (e opcionalmente DMARC) no DNS → aguarde *Verified*.
2. **API Keys → Create** com permissão *Sending access* restrita ao domínio → `RESEND_API_KEY`. Uma chave por ambiente.
3. `EMAIL_FROM="Rigor <nao-responda@mail.seudominio.com>"`.
4. Opcional: use o mesmo domínio no SMTP do Supabase Auth (Resend → SMTP) para o e-mail de código de login.

Sem `RESEND_API_KEY` e `EMAIL_FROM`, a exportação avisa só por push (ver `docs/adr/0006-email-transacional.md`).

---

## 10. Outros do app

| Variável | Onde obter | Observação |
| --- | --- | --- |
| `EXPO_PUBLIC_TERMS_URL` / `EXPO_PUBLIC_PRIVACY_URL` | `https://userigor.xyz/terms` e `https://userigor.xyz/privacy` (`apps/web`) | obrigatórias para lojas e para a tela Criar conta |
| `EXPO_PUBLIC_META_APP_ID` | developers.facebook.com → Create app → App ID | só para enviar ao Instagram Stories; requer build nova |
| `EXPO_PUBLIC_FOCUS_MODE` | — | deixe `false` até haver o entitlement Family Controls da Apple |

---

## 11. Onde cada chave fica

| Variável | Local (`.env`) | Staging | Produção |
| --- | --- | --- | --- |
| API (`apps/api`) | `apps/api/.env` | segredos do host da API (server **e** worker) | segredos do host, separados |
| App `EXPO_PUBLIC_*` | `apps/mobile/.env` | EAS env `preview` | EAS env `production` |
| `SENTRY_AUTH_TOKEN/ORG/PROJECT` | — | EAS secret | EAS secret |
| CI (GitHub Actions) | — | não precisa de chave: os testes usam Postgres do próprio CI | — |

O **worker** usa as mesmas variáveis da API; garanta que as duas instâncias recebam o mesmo conjunto (principalmente `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_*`, `EXPO_ACCESS_TOKEN`, `PUSH_ENABLED`, `RESEND_API_KEY`, `EMAIL_FROM`, `REVENUECAT_SECRET_API_KEY`).

## 12. Checklist por ambiente

- [ ] Supabase: projeto, URL, anon, service role, pooler e direta, Anonymous + Email OTP + Apple + Google, redirect `rigor://auth-callback`, `db:migrate` e `db:seed`.
- [ ] API publicada com `NODE_ENV=production`, `EXPO_PUBLIC_API_URL` apontando para ela, `GET /health` respondendo.
- [ ] EAS: variáveis do ambiente, credenciais iOS (APNs) e Android (FCM V1), build gerada.
- [ ] Apple: App ID com Sign in with Apple, `.p8`, Team/Key ID, `APPLE_CREDENTIAL_KEY` própria do ambiente.
- [ ] Google: clientes Web/iOS/Android (SHA-1 do EAS e da Play), Supabase configurado.
- [ ] RevenueCat: entitlement `premium`, offering, chaves públicas, secret, webhook do ambiente; compra e restauração testadas antes de `BILLING_ENFORCE_QUOTA=true`.
- [ ] OpenAI: projeto do ambiente, chave restrita, limites, modelos e preços; evals rodadas.
- [ ] Sentry e PostHog: DSNs/chaves e `EXPO_PUBLIC_APP_ENV`.
- [ ] Resend: domínio verificado, chave, `EMAIL_FROM`.
- [ ] Termos e privacidade publicados.

## 13. Segurança

- Nunca faça commit de `.env` (já ignorado no `.gitignore`).
- Gere segredos com `openssl rand -hex 32` (webhook) e `openssl rand -base64 32` (`APPLE_CREDENTIAL_KEY`).
- Rotação: OpenAI, Resend, Expo, RevenueCat secret e webhook podem ser trocados a qualquer momento (atualize API e worker juntos). **`APPLE_CREDENTIAL_KEY` não** pode ser trocada sem recifrar `apple_credentials`.
- Ao vazar a service role do Supabase, gere uma nova em Settings → API e atualize API e worker imediatamente.
