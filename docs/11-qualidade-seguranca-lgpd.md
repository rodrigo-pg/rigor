# 11 — Qualidade, segurança e LGPD

## Testes

| Camada | Ferramenta | O que cobre | Meta |
| --- | --- | --- | --- |
| `packages/domain` | `bun test` | todas as regras de 09, com tabelas de casos | ≥ 90% linhas |
| API unit | `bun test` | serviços com repositórios fake | caminhos felizes + erros de negócio |
| API integração | `bun test` + Postgres de teste | rotas reais, migrações, RLS ligada, idempotência, webhooks | todas as rotas |
| Mobile componentes | jest-expo + RNTL | `ui/*`, telas críticas | todo componente de `ui/` |
| E2E | Maestro (iOS simulador e Android emulador) | onboarding→primeiro treino; treino offline e sincronização; compra sandbox; foto de refeição (com API de IA falsa em staging) | rodar no CI noturno |
| IA | evals (08) | qualidade dos prompts | ao mudar prompt/modelo |

Casos obrigatórios do motor (exemplos que devem existir como testes):
- 90 × 6,6,6,7 com esforço Ideal e anilha de 1,25 kg disponível → 92,5 × 6 (`hit_target_ideal`).
- Mesmo caso sem anilha de 1,25 (menor salto 5 kg = 5,6% > 5%) → 90 × 7 (`jump_too_large`); depois de fechar 7 em todas as séries → 95 × 6.
- 92,5 × 6,6,6,5 com Difícil → mantém 92,5 (`missed_once`).
- Duas falhas seguidas → reduz.
- Ajuste para 45 min de um treino de 20 séries → 15 séries, principais intactos.
- Anilhas: 92,5 kg, barra 20, inventário padrão → por lado 25 + 10 + 1,25.

## CI (GitHub Actions)

`ci.yml` em todo PR: install com cache do Bun → `bun run check` (Biome, tsc, regra de import entre módulos, teste de RLS) → `bun test` (domain + api com serviço Postgres) → testes do mobile → build de tipos do app contra `type App`.
`api-deploy.yml`: `main` → staging; tag `api-v*` → produção (migrações rodam antes do deploy, só migrações compatíveis com a versão anterior: expandir → migrar → contrair).
`mobile-eas.yml`: `main` → EAS build `preview` + update OTA no canal staging; tag `app-v*` → build `production` e submissão. Updates OTA (`expo-updates`) só para JS sem mudança nativa, com `runtimeVersion` por política `fingerprint`.

## Observabilidade

- Sentry: app (com release e source maps do EAS) e API (server e worker). Alertas: taxa de erro > 2%, jobs `dead`, eventos `dead`, falhas de webhook, custo de IA acima do orçamento.
- Logs JSON com `requestId`, `userId` (UUID), `module`, `route`, latência. Sem dados pessoais nem conteúdo de saúde em log.
  - Implementado em `apps/api/src/platform/logger.ts`: linhas no estilo Nest.js (`[Rigor] pid - data NÍVEL [Contexto] mensagem campos +Δms`) ou JSON (`LOG_FORMAT=json`), com `LOG_LEVEL` (`error`, `warn`, `log`, `debug`, `verbose`) e cores com `LOG_COLORS=true`.
  - Contextos: `Bootstrap` (integrações ativas/desligadas), `RoutesResolver` (rotas por módulo; cada rota em `debug`), `HTTP` (método, rota-modelo, status, latência, código de erro, `user`, `req`; 4xx e lentas ≥ 1 s em `warn`, 5xx em `error`), `Jobs` e `Events` (tipo, duração, tentativa, falha com nome e mensagem do erro, próxima tentativa, dead), `Worker` (início, tarefas periódicas, encerramento) e `Alert` (eventos operacionais também enviados ao Sentry).
  - Nunca entram query string, corpo, tokens, e-mail ou dados de saúde.
- PostHog (eventos de produto): `onboarding_step_completed`, `program_generated`, `account_created`, `workout_started`, `set_logged`, `workout_completed`, `paywall_viewed`, `purchase_completed`, `meal_photo_analyzed`, `form_analysis_completed`, `share_created`, `invite_accepted`. Sem propriedades com dado de saúde. Opt-out em Perfil.
- Métricas de negócio: ativação (1º treino em 72 h), retenção semanal, conversão de cota→assinatura, % de séries registradas offline.

## Segurança

- Segredos só na API e no CI (GitHub Environments). App só tem chaves públicas.
- RLS ligada em todas as tabelas; teste automatizado.
- Autorização por recurso em todo serviço: todo acesso filtra por `user_id` do token (testes de "usuário A não acessa recurso de B" para cada rota com `:id`).
- Validação de entrada em todas as rotas; limites de tamanho (corpo 1 MB; uploads: foto 8 MB, quadro 2 MB).
- Uploads: só para o prefixo do próprio usuário; tipo verificado pelo cabeçalho do arquivo; EXIF de localização removido no app e reprocessado na API se necessário.
- Rate limit por usuário e por IP; limites específicos para IA, auth e convites.
- Conteúdo social: denúncia, ocultação automática após N denúncias, bloqueio de usuário, filtro de moderação da OpenAI em textos de post/comentário.
- Dependências: Renovate + `bun audit`/`npm audit` no CI.
- Backups: PITR do Supabase em produção; teste de restauração trimestral.
- Pentest leve antes do lançamento (OWASP MASVS para o app, OWASP API Top 10 para a API).

## LGPD

Dados de saúde (sono, frequência cardíaca, lesões, medidas, fotos corporais, alimentação, consumo de água, suplementos) são **dados pessoais sensíveis** (art. 5º, II e art. 11).

- **Base legal:** consentimento específico e destacado por finalidade (`consents`): `health_data` (prontidão, wearables, lesões), `progress_photos`, `ai_processing` (envio de imagens e dados de treino à OpenAI), `marketing`. Termos e privacidade aceitos ao criar conta.
- **Revogação** a qualquer momento em Perfil › Privacidade: desliga o recurso e apaga os dados da finalidade (ex.: revogar `health_data` apaga `health_daily` e `readiness_scores`).
- **Transparência:** política de privacidade lista operadores (Supabase, OpenAI, RevenueCat, Sentry, PostHog, provedor de e-mail, Expo) e transferência internacional de dados.
- **Direitos do titular:** exportar (`POST /v1/me/export`, ZIP com JSON + fotos), corrigir (telas de edição), excluir (`DELETE /v1/me`).
- **Minimização:** IA recebe só o necessário (sem nome, e-mail, rosto); fotos de progresso nunca vão para IA; analytics sem dados de saúde; localização da academia arredondada.
- **Retenção:** ver tabela de buckets em 05; logs 30 dias; backups conforme Supabase; dados de conta excluída removidos em até 7 dias.
- **Encarregado (DPO)** e canal de contato definidos antes do lançamento.
- **Idade:** público 16+; recursos de nutrição com déficit só para 18+ (ver 09).
- Registro das operações de tratamento (documento do jurídico) — fora do escopo do código, mas os campos de consentimento e auditoria precisam existir.

## Acessibilidade e i18n

- Contraste mínimo 4,5:1 (tokens já validados), alvos ≥ 44 pt, leitores de tela (VoiceOver/TalkBack) nas telas de treino, Dynamic Type até 130%.
  - Implementado: `Text` cresce com o tamanho de texto do sistema até 1,6× e `Display` (títulos) até 1,3×, para os cartões não quebrarem; ícones pequenos têm `hitSlop` até 44 pt; animações e confete respeitam "Reduzir movimento"; confete é oculto do leitor de tela; o bloco de água da Hoje expõe "+250 ml" como ação do VoiceOver; carregamentos anunciam "Carregando…".
- Nenhum texto fixo em componente: tudo via `t('chave')`. pt-BR completo na v1; en e es com a mesma estrutura de chaves (tradução revisada por humano antes de abrir os mercados).
- Formatação: números com `Intl.NumberFormat` do locale (vírgula em pt-BR/es), datas com fuso do usuário, unidades métricas por padrão (imperial opcional na interface).

## Lojas

- App Store: Sign in with Apple, exclusão de conta no app, rótulos de privacidade (dados de saúde, fotos, compras), uso do HealthKit justificado, entitlement Family Controls (modo foco) solicitado no M0.
- Google Play: Data safety, Health Connect (declaração de permissões), exclusão de conta também via página web simples (exigência do Play) — pode ser uma rota estática servida pela API.
