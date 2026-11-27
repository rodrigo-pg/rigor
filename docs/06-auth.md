# 06 — Autenticação e conta

## Visão

- **Supabase Auth** emite as sessões (JWT de acesso + refresh). O app guarda a sessão em `expo-secure-store` via adaptador de storage do `supabase-js`.
- A **API valida o JWT** em toda requisição (JWKS do projeto). Nunca confia em `userId` vindo do corpo.
- Métodos: **anônimo** (onboarding), **Sign in with Apple** (nativo), **Google** (nativo), **e-mail com código de 6 dígitos** (OTP).
- O usuário faz o onboarding inteiro **antes** de criar conta (o design pede isso: "Salve seu plano" vem no fim).

## Configuração do Supabase

| Item | Valor |
| --- | --- |
| Anonymous sign-ins | habilitado (com CAPTCHA/Attestation se houver abuso; rate limit por IP) |
| Apple provider | habilitado; Client IDs: bundle id do app iOS (e Services ID para web, se um dia houver) |
| Google provider | habilitado; Client IDs autorizados: Web client ID (audiência do idToken), iOS client ID, Android client ID |
| E-mail | OTP de 6 dígitos (template pt-BR/en/es com a marca), sem senha, confirmação desligada para OTP |
| JWT | chaves assimétricas (JWKS) se disponíveis no projeto; expiração do access token 1 h |
| Redirect URLs | `rigor://auth-callback` (para e-mail magic link, se usado como fallback) |
| SMTP | provedor transacional próprio (ex.: Resend/SES) com domínio da marca |

## Fluxos

### 1. Primeiro acesso (anônimo → onboarding)

```
App abre sem sessão
  └─ "Começar" → supabase.auth.signInAnonymously()
       └─ JWT com is_anonymous=true
            └─ API: plugin auth aceita; identity cria `users` (is_anonymous=true) no primeiro request (upsert lazy)
                 └─ Onboarding → POST /v1/onboarding (dados gravados sob o userId anônimo)
                      └─ Tela "Plano pronto" → "Salvar plano e começar" → tela Criar conta
```
Regras: usuário anônimo pode fazer onboarding e ver o plano; **não** pode iniciar treino, comprar, postar ou usar IA de imagem (`requireRegistered`). Anônimos inativos por 30 dias são apagados por job.

### 2. Criar conta / converter o anônimo

Objetivo: o usuário termina com **uma** conta registrada contendo os dados do onboarding.

**Caminho A — vincular ao mesmo usuário (preferido quando suportado):**
- E-mail: `supabase.auth.updateUser({ email })` no usuário anônimo → OTP → verificado: o mesmo `userId` vira permanente.
- Apple/Google: usar vinculação de identidade ao usuário anônimo **se** o SDK do Supabase suportar vincular com `idToken` nativo na versão usada. Validar no M1 e registrar ADR.

**Caminho B — novo usuário + claim (fallback garantido):**
```
1. App guarda o access token anônimo atual (anonToken) em memória
2. Login nativo:
   Apple: expo-apple-authentication.signInAsync({ requestedScopes: [FULL_NAME, EMAIL], nonce: sha256(rawNonce) })
          → supabase.auth.signInWithIdToken({ provider: 'apple', token: identityToken, nonce: rawNonce })
   Google: GoogleSignin.signIn() → idToken
          → supabase.auth.signInWithIdToken({ provider: 'google', token: idToken })
3. Agora há sessão registrada (newToken). App chama:
   POST /v1/auth/claim   Authorization: Bearer newToken   body: { anonymousAccessToken: anonToken }
4. API valida os DOIS tokens, confere que o anônimo é is_anonymous=true e não foi reivindicado,
   e em uma transação pede a cada módulo para transferir os dados (serviço `transferOwnership(fromUserId, toUserId, tx)`
   exposto por todos os módulos que têm dados de onboarding: identity, gyms, programming, training, progress, billing).
   Publica identity.user_claimed. Marca o anônimo para exclusão.
5. Se o usuário registrado JÁ tinha dados (login em conta existente): não sobrescreve; o app pergunta
   "Você já tem um plano nesta conta. Usar o plano antigo ou o novo?" e o claim recebe { strategy: 'keep_existing' | 'use_new' }.
```
`transferOwnership` é a única exceção em que um módulo recebe ordem de mexer em dados por conta de outro; cada módulo implementa a sua, dentro do seu repositório.

### 3. Sign in with Apple — exigências
- Obrigatório no iOS porque oferecemos Google (diretriz 4.8 da App Store).
- Nome completo só vem no **primeiro** login: o app envia `fullName` para `PATCH /v1/me` imediatamente.
- E-mail pode ser relay privado (`@privaterelay.appleid.com`): tratar como e-mail válido.
- **Revogação na exclusão de conta (exigência da Apple):** no login, o app envia o `authorizationCode` para `POST /v1/auth/apple/credential`; a API troca por refresh token no endpoint de token da Apple (client secret JWT assinado com a chave `.p8`) e guarda cifrado em `apple_credentials`. Na exclusão de conta, chama o endpoint de revogação da Apple.

### 4. Google
- `@react-native-google-signin/google-signin` configurado com `webClientId` (audiência aceita pelo Supabase) e `iosClientId`.
- No iOS, se a validação de nonce falhar com o login nativo do Google, habilitar a opção de pular checagem de nonce para Google no Supabase (comportamento conhecido do SDK nativo) e registrar no ADR.

### 5. E-mail com código
- `signInWithOtp({ email, options: { shouldCreateUser: true } })` → usuário digita o código → `verifyOtp({ email, token, type: 'email' })`.
- Reenvio após 60 s. Mensagens de erro do tom de voz ("Código errado. Confira o e-mail mais recente.").

### 6. "Já tenho conta" (tela de boas-vindas)
Vai direto para login (Apple/Google/e-mail) sem criar anônimo. Após login: `GET /v1/me` → se `hasActiveProgram`, vai para Hoje; senão, onboarding já autenticado.

### 7. Sessão no app
- `supabase.auth.onAuthStateChange` atualiza o cliente Eden (header `Authorization`) e o React Query (limpa cache ao trocar de usuário).
- Refresh automático pelo `supabase-js`; ao voltar do background, `startAutoRefresh`.
- Resposta 401 da API → tenta `refreshSession()` uma vez → se falhar, logout local e volta para boas-vindas.
- Após login registrado: `Purchases.logIn(userId)` (RevenueCat) e registro do token de push.

### 8. Logout
`supabase.auth.signOut()`, `Purchases.logOut()`, limpar MMKV (exceto preferências de aparelho), limpar React Query, remover token de push (`DELETE /v1/me/devices/:id`).

### 9. Exclusão de conta (obrigatória na App Store e Play)
Perfil › Conta › Excluir conta → confirmação digitando "EXCLUIR" → `DELETE /v1/me`:
1. identity cria `account_deletions` e publica `identity.user_deletion_requested`.
2. Cada módulo apaga seus dados e arquivos do Storage (handler idempotente) e registra em `modules_done`.
3. billing **não cancela** a assinatura (só a loja pode): o app mostra antes "Cancele a assinatura nas configurações da loja" com link.
4. Revoga token Apple, apaga `auth.users` via Admin API do Supabase, marca `completed_at`.
5. Prazo máximo: 7 dias (meta: minutos). Logs/backup seguem a política de retenção (ver 11).

## Validação de JWT na API (platform/auth)

```ts
// pseudocódigo
const jwks = createRemoteJWKSet(new URL(env.SUPABASE_JWKS_URL))     // jose, com cache
async function verify(token: string) {
  const { payload } = await jwtVerify(token, jwks, { audience: 'authenticated', issuer: `${env.SUPABASE_URL}/auth/v1` })
  return { userId: payload.sub!, isAnonymous: payload.is_anonymous === true, email: payload.email as string | undefined }
}
// fallback HS256 com SUPABASE_JWT_SECRET se o projeto ainda usar chave simétrica
```
- Plugin Elysia `derive` → `auth`; `beforeHandle` nas rotas protegidas.
- Upsert lazy em `users` no primeiro request de um `sub` desconhecido (com `is_anonymous` do token).
- Guardas compostas: `requireRegistered`, `requirePremium`, `requireWorkoutQuota`.

## Segurança
- Rate limit por IP em `/v1/auth/claim` e criação de anônimos.
- `claim` só aceita token anônimo emitido há menos de 24 h e ainda não reivindicado.
- Nunca logar tokens. Mascarar e-mail em logs.
- Service role do Supabase só na API (exclusão de usuário, Storage).
