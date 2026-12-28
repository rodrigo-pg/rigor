# Publicação nas lojas (App Store e Google Play)

Processo de ponta a ponta para publicar o Rigor: da build ao app aprovado. Complementa o [guia de chaves](guia-chaves.md) (credenciais e ambientes) e os gates de lançamento de [`12-plano-de-implementacao.md`](12-plano-de-implementacao.md) (M12) e [`11-qualidade-seguranca-lgpd.md`](11-qualidade-seguranca-lgpd.md).

Dados fixos do app:

| Item | Valor |
| --- | --- |
| Nome | Rigor |
| Bundle ID (iOS) / package (Android) | `app.rigor.mobile` |
| Projeto EAS | `@rodrigo_rodrigues/rigor` (`f3255cdb-e1a8-4682-91d0-514820938ffa`) |
| Time Apple | `69YWMU6BFV` (conta individual) |
| Perfis EAS | `development`, `preview` (staging, distribuição interna), `production` (lojas) — cada um carrega o ambiente de variáveis de mesmo nome no EAS |
| Versão visível | `version` em `apps/mobile/app.config.ts` (hoje `0.1.0`) |

> O app **não usa atualização OTA** (`expo-updates` não está instalado). Toda mudança no app, inclusive de variável `EXPO_PUBLIC_*`, exige **build nova e novo envio**.

---

## 1. Visão geral do fluxo

```
variáveis no EAS ─► eas build (production) ─► eas submit ─► TestFlight / Teste interno
                                                              │ beta (M12: 30–50 pessoas, 3 semanas)
                                                              ▼
                                    ficha da loja + privacidade + assinaturas ─► revisão ─► publicação
```

1. **Pré-requisitos** (seção 2): contas, backend de produção, páginas legais.
2. **Build** de produção pelo EAS (seção 3).
3. **Envio** para App Store Connect / Play Console (seções 4 e 5).
4. **Testes** em TestFlight / trilhas de teste do Play.
5. **Ficha da loja**, rótulos de privacidade e assinaturas (seções 6 e 7).
6. **Revisão** e **publicação** (seção 8), com o checklist da seção 10.

---

## 2. Pré-requisitos (uma vez)

**Contas**
- Apple Developer Program ativo (pago) — já existe (time `69YWMU6BFV`).
- Google Play Console (taxa única) — criar se ainda não existir; contas pessoais novas exigem **teste fechado com 12 testadores por 14 dias** antes de liberar produção.
- RevenueCat, Supabase de produção, OpenAI, Sentry, PostHog, Resend: ver [guia de chaves](guia-chaves.md).

**Backend de produção no ar**
- Projeto Supabase `rigor-prod` com `db:migrate` e `db:seed` aplicados.
- API e worker de produção publicados (Coolify), `GET /health` respondendo em HTTPS.
- Migrações: o container da API (`RIGOR_PROCESS=server`) roda `bun src/migrate.ts` antes de subir; não use o "Pre-deployment command" do Coolify para isso (ele roda no container antigo, sem as migrações novas). Precisa de `DATABASE_URL_DIRECT` (porta 5432) nas variáveis da API.
- Variáveis de produção no EAS: `bunx eas-cli env:push --environment production --path .env.production` (com `EXPO_PUBLIC_API_URL` de produção e `EXPO_PUBLIC_APP_ENV=production`).

**Páginas públicas** (obrigatórias nas duas lojas)
- Política de privacidade (`EXPO_PUBLIC_PRIVACY_URL`) e termos de uso (`EXPO_PUBLIC_TERMS_URL`).
- Página de suporte (e-mail de contato basta).
- **Página de exclusão de conta** acessível pela web (exigência do Google Play): explica como excluir pelo app (Perfil → Conta) e oferece um contato para pedir a exclusão sem o app.

**Credenciais de assinatura**
- In-App Purchase key e App Store Connect API key no RevenueCat (já orientado).
- Conta de serviço do Google Play no RevenueCat (para Android).
- Entitlement **`premium`** e uma Offering atual no RevenueCat.

---

## 3. Build de produção

```bash
cd ~/Projects/rigor/apps/mobile
bunx eas-cli env:list --environment production          # confira as variáveis
bunx eas-cli build --platform ios --profile production
bunx eas-cli build --platform android --profile production
```

- **Número de build:** cada envio exige um número maior que o anterior. Recomendado adicionar `"autoIncrement": true` ao perfil `production` em `eas.json` (com `"cli": { "appVersionSource": "remote" }`), para o EAS controlar o número.
- **Versão visível:** suba `version` no `app.config.ts` a cada lançamento público (ex.: `1.0.0`, `1.0.1`).
- **Credenciais iOS** (certificado, perfil APP_STORE e chave de push) já estão no EAS. **Android:** na primeira build o EAS cria o keystore; guarde o backup (`eas credentials -p android` → Download) e configure o FCM V1 para push.
- O Android produção gera **AAB** (formato exigido pelo Play).

---

## 4. iOS: App Store Connect

### 4.1 Criar o app (uma vez)
appstoreconnect.apple.com → **Apps → + → New App**: iOS, nome **Rigor**, idioma principal **Português (Brasil)**, Bundle ID `app.rigor.mobile`, SKU `rigor-ios`. Anote o **Apple ID** numérico do app (App Information).

### 4.2 Enviar a build
```bash
bunx eas-cli submit --platform ios --latest
# ou, em um passo só:
bunx eas-cli build --platform ios --profile production --auto-submit
```
Na primeira vez o EAS pede login Apple ou uma **App Store Connect API key** (a mesma criada para o RevenueCat serve). A build aparece em **TestFlight** após o processamento (10–30 min).

Se a Apple perguntar sobre **criptografia** (export compliance): o app usa só HTTPS/TLS padrão; responda que usa criptografia isenta. Para não perguntar a cada build, adicione `ios.infoPlist.ITSAppUsesNonExemptEncryption: false` no `app.config.ts`.

### 4.3 TestFlight
- **Internos** (até 100 usuários da equipe no App Store Connect): disponível logo após o processamento, sem revisão.
- **Externos** (até 10.000, por e-mail ou link público): a primeira build de cada versão passa por uma revisão de beta (geralmente < 24 h). É onde roda o **beta do M12**.
- Compras no TestFlight usam o ambiente **sandbox** (não cobram).

---

## 5. Android: Google Play Console

### 5.1 Criar o app (uma vez)
play.google.com/console → **Create app**: nome Rigor, idioma padrão Português (Brasil), App, Gratuito (com compras no app), aceite as declarações.

### 5.2 Primeiro envio é manual
O Google exige que o **primeiro AAB seja enviado pela interface**: Testing → **Internal testing** → Create release → envie o `.aab` baixado do EAS.

Depois disso, automatize:
1. Google Cloud → conta de serviço com chave JSON; Play Console → **Users and permissions** → convide o e-mail da conta com permissão de releases.
2. `bunx eas-cli submit --platform android --latest` (o EAS pede o caminho do JSON; configure `submit.production.android.serviceAccountKeyPath` e `track: "internal"` no `eas.json`).

### 5.3 Trilhas
- **Teste interno** (até 100 pessoas, sem revisão longa) → **teste fechado** → **produção**.
- Contas pessoais criadas recentemente: **12 testadores por 14 dias** em teste fechado antes de pedir acesso à produção.
- **Play App Signing** fica ativo: depois de ativar, crie no Google Cloud um cliente OAuth **Android** com o **SHA-1 da chave de assinatura do Play** (App integrity), além do SHA-1 do EAS, senão o login com Google falha na versão da loja.

---

## 6. Ficha da loja

| Item | App Store | Google Play |
| --- | --- | --- |
| Nome / subtítulo | Rigor + subtítulo (30 caracteres) | Rigor + descrição curta (80) |
| Descrição | até 4.000 caracteres | até 4.000 caracteres |
| Palavras-chave | campo próprio (100 caracteres) | não existe; use a descrição |
| Ícone | vem da build (`assets/icon.png`, 1024×1024 sem transparência) | 512×512 enviado na ficha |
| Imagem de destaque | — | 1024×500 obrigatória |
| Capturas | iPhone 6,9" obrigatório; iPad 13" se `supportsTablet: true` | mínimo 2 de celular |
| URLs | suporte, marketing (opcional), privacidade | site, e-mail de suporte, privacidade |
| Categoria | Saúde e fitness | Saúde e fitness |
| Classificação etária | questionário (marcar conteúdo gerado por usuários) | questionário IARC |
| Idiomas | pt-BR principal; en/es se lançar nesses mercados | idem |

**Sobre `supportsTablet: true`:** com ele ativo a Apple exige capturas de iPad e revisa o layout em iPad. Se o iPad não for prioridade, defina `false` no `app.config.ts` antes do primeiro envio.

**Capturas:** use as telas do design (`docs/design/telas/`) como referência; gere a partir de uma build real com dados de demonstração (sem dados pessoais reais).

---

## 7. Privacidade e assinaturas

### 7.1 Rascunho do rótulo de privacidade (App Store "App Privacy" / Play "Data safety")

Levantado a partir do que o código coleta hoje. **Revise com o jurídico antes de enviar** e mantenha alinhado com a política de privacidade.

| Dado | Onde no app | Vinculado à pessoa | Uso | Rastreamento |
| --- | --- | --- | --- | --- |
| E-mail | login por código, Apple, Google | sim | funcionalidade do app, suporte (e-mail da exportação) | não |
| Nome / nome de usuário | perfil social | sim | funcionalidade | não |
| Saúde e condicionamento (peso, medidas, idade, altura, lesões, treinos, alimentação) | onboarding, treino, progresso, nutrição | sim | funcionalidade | não |
| Fotos | progresso, refeição, equipamento, posts | sim | funcionalidade (foto de refeição e equipamento vai para IA, com consentimento; progresso nunca vai para IA) | não |
| Localização aproximada (~100 m) | academias (opcional) | sim | funcionalidade | não |
| Compras | assinatura (RevenueCat) | sim | funcionalidade | não |
| Conteúdo gerado (posts, comentários) | feed e grupos | sim | funcionalidade | não |
| Identificadores (ID do usuário) | PostHog, Sentry | sim | analytics, diagnóstico | não |
| Dados de uso (eventos de produto) | PostHog, com opção de desligar | sim | analytics | não |
| Diagnóstico (falhas, desempenho) | Sentry | sim | diagnóstico | não |

- **Rastreamento (ATT):** o app não faz rastreamento entre apps nem publicidade, então **não** precisa do aviso de App Tracking Transparency. Responda "não" a "used for tracking".
- **Criptografia em trânsito:** sim (HTTPS). **Exclusão de dados:** sim, dentro do app e pela página web.
- Analytics não envia dados de saúde (tipos restritos em `apps/mobile/src/lib/analytics.ts`).

### 7.2 Permissões declaradas
Textos já definidos em `apps/mobile/app.config.ts`: câmera, fotos, localização só em uso (sem segundo plano) e notificações. Sem microfone. Não peça permissões que o app não usa.

### 7.3 Assinaturas
- **App Store:** Monetization → Subscriptions → crie o **grupo** e os produtos (mensal/anual) com preço, nome, descrição e captura do paywall. **A primeira assinatura precisa ser enviada junto com a primeira versão do app** (selecione-a na página da versão).
- **Google Play:** Monetize → Products → Subscriptions → mesmos produtos e planos base.
- Importe ou cadastre os produtos no RevenueCat, ligue ao entitlement `premium` e à Offering atual.
- Teste compra **e restauração** no sandbox (TestFlight / teste interno com conta de teste de licença) antes de `BILLING_ENFORCE_QUOTA=true` na API de produção.
- O paywall precisa mostrar preço, período, renovação automática, **Restaurar compras** e links de termos e privacidade (já presentes em `features/billing/screens/paywall.tsx`).

---

## 8. Revisão e publicação

### 8.1 Notas para o revisor (App Review Information / instruções de acesso do Play)
Sem conta de demonstração: o revisor usa a própria conta sandbox. Texto sugerido:

> Rigor requires a subscription before creating an account (hard paywall after the onboarding questionnaire). Please complete the questionnaire, subscribe with your sandbox Apple Account (no charge), then sign in with Apple. Restore Purchases is on the paywall. Account deletion: Profile › Minha conta › Excluir conta. Health data (weight, injuries, food, water, supplements) is only stored after an explicit consent screen; meal photo analysis asks for consent before the first photo. Training loads and calorie targets come from fixed rules shown in Profile › Metodologia; the app is not medical advice. Privacy: https://userigor.xyz/privacy · Terms: https://userigor.xyz/terms

- Contato e telefone do responsável.

### Páginas públicas (`apps/web`, SvelteKit estático; ver ADR 0008)
| Página | URL | Onde usar |
| --- | --- | --- |
| Política de Privacidade | `https://userigor.xyz/privacy` | App Store Connect › App Privacy › Privacy Policy URL; `EXPO_PUBLIC_PRIVACY_URL` |
| Termos de Uso | `https://userigor.xyz/terms` | descrição da loja (EULA) e `EXPO_PUBLIC_TERMS_URL` |
| Suporte | `https://userigor.xyz/support` | App Store Connect › Support URL |
| Exclusão de conta | `https://userigor.xyz/delete-account` | Google Play › Data safety |

Preencha `owner` em `apps/web/src/lib/owner.ts` (controlador, CPF/CNPJ, cidade, encarregado) antes de publicar. Os e-mails `suporte@` e `privacidade@` precisam receber mensagens.

### 8.2 Enviar
- **App Store:** na versão, selecione a build e as assinaturas → **Add for Review** → Submit. Revisão típica de 24–48 h. Escolha publicação **manual** (você aperta "Release") ou automática/agendada.
- **Google Play:** crie a release na trilha de **produção** (ou promova a do teste fechado) → revisão (horas a alguns dias). Use **lançamento gradual** (ex.: 10% → 50% → 100%).

### 8.3 Motivos comuns de rejeição a evitar neste app
| Diretriz | Situação no Rigor |
| --- | --- |
| 4.8 Login com Apple quando há login de terceiros | implementado |
| 5.1.1(v) Exclusão de conta no app (com revogação Apple) | implementado |
| 3.1.1 / 3.1.2 Compras no app, restaurar, informações da assinatura | implementado; testar no sandbox |
| 1.2 Conteúdo gerado por usuários: denunciar, bloquear, moderar | implementado |
| 2.1 Completude: nada "em breve" ou quebrado | **atenção:** "vídeo indisponível" no catálogo, modo foco sem bloqueio real (`EXPO_PUBLIC_FOCUS_MODE=false` mantém desligado) e análise de execução sem modelo. Esconda ou conclua antes de enviar |
| 5.1.1 Permissões com finalidade clara | textos definidos |
| 1.4.1 Saúde: sem promessa médica | textos definidos; revisar descrição da loja |
| 2.3 Metadados fiéis | capturas e descrição devem mostrar só o que existe |

---

## 9. Atualizações

1. Suba `version` no `app.config.ts` (e deixe o EAS incrementar o número de build).
2. **Migrações primeiro:** aplique no banco de produção e publique API/worker **antes** de liberar o app que depende delas; a API precisa continuar compatível com a versão anterior do app que ainda está nos aparelhos.
3. `eas build --profile production` → `eas submit` → TestFlight / teste interno → revisão.
4. Acompanhe Sentry (crash-free ≥ 99,5%, meta do M12) e pause o lançamento gradual do Play se houver regressão.

---

## 10. Checklist de envio

**Antes da build**
- [ ] Variáveis `production` no EAS (`env:list`), API de produção no ar com `/health` ok.
- [ ] `version` atualizada; `ITSAppUsesNonExemptEncryption` definido; decisão sobre `supportsTablet`.
- [ ] Recursos incompletos escondidos ou concluídos (seção 8.3).

**Lojas**
- [ ] App criado no App Store Connect e no Play Console.
- [ ] Ficha: textos, capturas, ícone, categoria, classificação etária, URLs.
- [ ] Rótulo de privacidade (App Store) e Data safety (Play) conferidos com a política.
- [ ] Página web de exclusão de conta publicada (Play).
- [ ] Assinaturas criadas nas duas lojas, ligadas ao `premium` no RevenueCat; compra e restauração testadas no sandbox.

**Testes**
- [ ] TestFlight interno e teste interno do Play instalados em aparelho real.
- [ ] Login Apple, Google e e-mail; push recebido; compra sandbox; exclusão de conta.
- [ ] Beta externo do M12 concluído (30–50 pessoas, 3 semanas, crash-free ≥ 99,5%).

**Envio**
- [ ] Notas para o revisor com acesso de teste.
- [ ] Assinatura selecionada junto com a primeira versão (iOS).
- [ ] Publicação manual ou gradual definida.

## Atualizações sem build (EAS Update)
- `expo-updates` com `runtimeVersion: { policy: "fingerprint" }`; o build `production` usa o canal `production`.
- Mudança só de JavaScript (telas, textos, regras do app): `cd apps/mobile && bun run update` publica no canal `production` com as variáveis do ambiente `production` do EAS. O app baixa ao abrir e aplica na abertura seguinte.
- Mudança nativa (biblioteca nova com código nativo, permissão, ícone, `app.config.ts` nativo, versão do Expo): o fingerprint muda e precisa de build novo; updates antigos não chegam a builds com outro fingerprint.
- Updates precisam respeitar a App Review (2.5.2): só correções e ajustes, sem mudar o propósito do app.

## Build local (sem gastar a cota do EAS)
- Requisitos no Mac: Xcode com a plataforma iOS (Xcode › Settings › Components, ou `xcodebuild -downloadPlatform iOS`), CocoaPods, `brew install fastlane` e os certificados intermediários da Apple (WWDR G3–G6) no Keychain; sem eles o EAS acusa "Distribution certificate … hasn't been imported successfully".
- `cd apps/mobile && bun run build:ios` gera `rigor.ipa` com as credenciais e variáveis `production` do EAS (o número do build sobe sozinho); `bun run submit:ios` envia ao App Store Connect e apaga o arquivo; `bun run release:ios` faz os dois. `.ipa`/`.apk`/`.aab` estão no `.gitignore`.
