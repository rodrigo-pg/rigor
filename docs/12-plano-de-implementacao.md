# 12 — Plano de implementação

Marcos em ordem de dependência. Cada marco termina com o app rodando em staging. Tarefas são do tamanho de 1 PR (≤ ~600 linhas de diff). Formato de cada tarefa: **o que fazer · docs de referência · critério de aceite**. Toda tarefa que entrega tela tem também o critério implícito: **visualmente igual à imagem correspondente em `docs/design/telas/`** (comparar com screenshot do simulador no PR).

Legenda de referência: [A]rquitetura 01, [M]obile 02, [API] 03, [Mod] 04, [D]ados 05, [Auth] 06, [P]agamentos 07, [IA] 08, [R]egras 09, [T]elas 10, [Q]ualidade 11.

---

## M0 · Fundação

1. **Monorepo**: Bun workspaces, Turborepo, Biome, tsconfig base estrito, `packages/config`. · A · `bun run check` e `bun run test` rodam vazios sem erro.
2. **API esqueleto**: Elysia com `platform/config` (env validado), logger, requestId, errorHandler, `/health`, Swagger fora de produção, Dockerfile, `server.ts` e `worker.ts`. · API · `GET /health` 200; env faltando derruba o boot com mensagem clara.
3. **Banco**: Drizzle + postgres.js (pooler, `prepare:false`), drizzle-kit, migração inicial com extensões, tabelas de plataforma (`outbox_events`, `processed_events`, `jobs`, `idempotency_keys`, `ai_requests`), teste "todas as tabelas com RLS". · D · migração aplica do zero no Supabase local.
4. **Eventos e jobs**: `publish`, registro de handlers, worker com `SKIP LOCKED`, retry/backoff, `dead`, cron interno. · API · teste de integração: evento publicado em transação revertida não é despachado; handler duplicado executa uma vez.
5. **Regra de import entre módulos** no `check`. · API · PR que importa `modules/x/service.ts` de outro módulo falha.
6. **Mobile esqueleto**: Expo dev build, expo-router com rotas vazias dos 8 fluxos, providers (React Query + persistência MMKV, i18n, Sentry), cliente Eden, Metro monorepo. · M · app abre em iOS e Android, navega entre abas.
7. **Design system**: `packages/design-tokens` a partir de `docs/design/marca/tokens.json`, fontes de `docs/design/marca/fontes` (cores dos dois temas, tipografia, espaços, raios), fontes, componentes `ui/` (Screen, Text, Display, NumberWithUnit, Button, Card, Chip, Option, Field, Toggle, Ring, Bars, Sheet, ProgressSegments, Avatar, Placeholder) com testes. · M, T · página de catálogo de componentes em rota de dev; componentes batem com as imagens de `docs/design/telas`.
8. **CI/CD**: workflows de A/Q; ambientes staging/prod do Supabase; deploy da API em staging; EAS preview. · Q · PR verde; merge na main publica API e build preview.
9. **Pedidos externos**: entitlement Family Controls (Apple), contas de desenvolvedor, RevenueCat projeto, OpenAI org/projeto e limites, domínio e e-mail transacional. · README · registrados no README como feitos.
10. **ADRs 0001–0005**. · A

## M1 · Identidade e autenticação

1. Plugin de auth (JWKS + fallback), guardas, upsert lazy de `users`. · Auth · token inválido 401; anônimo bloqueado em rota `requireRegistered`.
2. Módulo identity: `users`, `user_settings`, `consents`, `devices`; `GET/PATCH /me`, settings, consents, devices. · Mod, D · testes de integração das rotas.
3. App: anônimo no "Começar", sessão em SecureStore, interceptor 401→refresh. · Auth, M
4. Login Apple, Google e e-mail OTP no app (tela Criar conta e "Já tenho conta"). · Auth, T · login real nos três em staging.
5. Claim anônimo → registrado (caminho B) com `transferOwnership` em identity (demais módulos entram nos marcos seguintes, cada um adicionando a sua). · Auth · teste: dados do anônimo aparecem no registrado; anônimo marcado para exclusão.
6. Credencial Apple (troca do code) e exclusão de conta ponta a ponta (com revogação). · Auth · conta excluída some de `auth.users`; login Apple pede consentimento de novo.
7. Exportação de dados (job + ZIP + e-mail). · Q

## M2 · Catálogo e academias

1. Schema catalog + seeds (músculos, padrões, equipamentos, ≥ 150 exercícios iniciais com i18n pt-BR, substituições, razões, estudos de metodologia com as 6 referências, badges). · D · `db:seed` idempotente.
2. Endpoints do catálogo + busca com `unaccent`/trigram. · Mod · "agachamento" acha "Agachamento livre"; filtros funcionam.
3. Mídia de exercícios: bucket público, upload por script, URLs no detalhe. · D
4. Módulo gyms: CRUD, presets, equipamentos, anilhas, barras, halteres, stacks, `getGymLoadModel`, `transferOwnership`. · Mod
5. `packages/domain/load`: e1RM, arredondamentos, anilhas por lado, menor salto — com os casos de Q. · R
6. Telas: Biblioteca, Exercício (sem análise), Academias, Equipamentos da academia (sem foto). · T

## M3 · Programação e onboarding

1. `packages/domain/programming`: divisões, volume, seleção, fit-duration, lesões. · R · testes de tabela por combinação dias × experiência × objetivo.
2. Módulo programming: schema, perfil, lesões, check-ins, programa, `POST /v1/onboarding` orquestrando identity/gyms/progress(peso)/programming na mesma transação, `transferOwnership`. · Mod
3. Telas do onboarding completas com rascunho persistido e validação, Montando o plano, Plano pronto, Por que esse plano + detalhe. · T · E2E: do Começar ao Plano pronto em < 3 min, sem rede só falha em "Montando" com retry.
4. Progress mínimo para o onboarding: `body_metrics` + `addBodyMetric`. · Mod

## M4 · Motor de treino

1. `packages/domain/progression`: prescrição, regras com `ruleId`, atualização após sessão, aquecimento, deload, recordes. · R · todos os casos de Q passam.
2. Módulo training: schema, handler de `program_generated` (estimativas/progressões, com `runInline` no onboarding), `GET /training/today`, início de sessão (sem guarda de cota ainda), comandos idempotentes, rationale, substitutos, conclusão, abandono (cron), histórico, recordes, eventos. · Mod
3. App: store de treino offline + fila de comandos + sincronização; telas Hoje, Ajustar treino, Série, Por que esse peso, Anilhas, Descanso (com notificação local), Esforço, Trocar, Treino concluído (sem IA). · M, T · E2E: modo avião do início ao fim do treino; ao voltar a rede, sessão concluída no servidor igual à local.
4. Programming assina `session_completed` (avança dia/semana) e `pain_reported`. · Mod
5. Check-in de lesão (cron + push + tela). · T

## M5 · Assinatura

1. Módulo billing: schema, região, cota, `assertCanStartWorkout` ligado ao início de sessão, `requirePremium`, status, sync, webhook com job e leitura do subscriber, `transferOwnership`. · P · fixtures de webhook cobrindo todos os tipos.
2. App: RevenueCat configurado, `logIn`, paywall com offerings, restaurar, assinatura ativa, banner de último grátis, tratamento de 402 em qualquer chamada. · P, T · E2E sandbox.
3. Produtos nas lojas e no RevenueCat (preços definidos). · P

## M6 · Progresso e saúde

1. `packages/domain/readiness` e `strength`. · R
2. Módulo progress completo: medidas, fotos (upload assinado), health daily, prontidão (cron), força (por evento), volume semanal, overview, retrospectiva (job mensal). · Mod
3. App: HealthProvider iOS/Android, consentimento `health_data`, sincronização diária; telas Visão geral, Força, Prontidão, Medidas, Fotos, Retrospectiva; prontidão no Hoje e regra `low_readiness` com escolha do usuário. · M, T
4. Tabela `strength_standards` preenchida pelo profissional. · README (decisão em aberto)

## M7 · Recursos de IA

1. `platform/ai`: cliente, registry de prompts, saída estruturada, validação, `ai_requests`, limites, orçamento, adaptador falso para testes. · IA
2. Resumo do treino (job após conclusão, validação de números, fallback por template) + tela. · IA, T
3. Texto do "Por que esse peso?" com templates por `ruleId` + variação com cache. · IA
4. Leitura de faixa de peso por foto (upload, análise, confirmação) no Perfil › Academias. · IA, T
5. Análise de execução: módulo nativo/plugin de pose (ADR), métricas por rep para 4 exercícios, `domain/form`, endpoint, telas gravar/resultado. · IA, R, T · em vídeos de teste rotulados, classificação `warn` bate com o rótulo em ≥ 80%.
6. Evals iniciais para cada feature. · IA

## M8 · Alimentação

1. Importar TACO para `foods`; integração Open Food Facts por código de barras (com cache em `foods`). · D
2. `packages/domain/nutrition` (metas, distribuição, revisão semanal, pisos). · R · validado com nutricionista.
3. Módulo nutrition: perfil, metas, dia, cardápio (IA com validação/otimização), troca, foto (IA + pós-processamento), logs, revisão semanal (cron), lista de compras; assina `session_completed` e `body_weight_recorded`. · Mod, IA
4. App: convite após Plano pronto, card no Hoje, telas Meta, Preferências, Cardápio, Alimentação hoje, Câmera (visor com cantos e régua), Refeição reconhecida, Ajuste semanal, Lista de compras; busca e código de barras. · T

## M9 · Gamificação e modo foco

1. `domain/gamification` (XP, níveis, sequência, proteções). · R
2. Módulo gamification com handlers e crons, medalhas semeadas, endpoints. · Mod
3. App: sequência no Hoje, Nível e medalhas, Proteção de sequência, push de risco. · T
4. Modo foco: módulo nativo (iOS Family Controls / Android) via config plugin do Expo, liberar no descanso, ativar ao iniciar treino. · M · funciona em aparelho físico; se o entitlement não sair, feature flag desligada.

## M10 · Social e compartilhamento

1. Módulo social: perfis, follows, grupos, convites (deep link), sugestão por academia, desafios (cron), feed, posts com mídia, comentários, reações, denúncias, moderação. · Mod
2. App: Feed, Grupos, Desafio, Compartilhar (4 cards já desenhados) e Editor de story com renderização local e compartilhamento para Instagram Stories. · T
3. Post automático de PR (opt-in) e progresso de desafios por evento. · Mod

## M11 · Suporte e sugestões

1. Decisão do helpdesk (ADR) e integração de handoff/webhook. · README
2. Módulo support: conversas, assistente com FAQ e ferramentas de leitura, anexos, handoff; sugestões e votos. · Mod, IA
3. App: Suporte (chat) e Sugestões. · T

## M12 · Lançamento

1. Revisão LGPD completa (consentimentos, política, operadores, DPO). · Q
2. Acessibilidade e Dynamic Type nas telas de treino; revisão de textos com o tom de voz; en/es com chaves completas. · Q
3. Performance: startup < 2 s em aparelho médio, tela de treino a 60 fps. · M
4. Pentest leve e correções. · Q
5. Fichas das lojas, rótulos de privacidade, Data safety, página web de exclusão de conta. · Q
6. Beta fechado (TestFlight/Play internal) com 30–50 pessoas por 3 semanas; métricas de ativação e crash-free ≥ 99,5%.

---

## Ordem de trabalho para o agente

- Seguir M0 → M12. Dentro do marco, seguir a numeração.
- Antes de cada tarefa: ler os docs indicados e o código do módulo.
- Ao terminar: atualizar o doc se o contrato mudou e registrar a tarefa concluída em `docs/progresso.md` (marco, número, PR) no mesmo PR.
- Dúvida de produto que estes docs não respondem: registrar em `docs/duvidas.md` com a sugestão de resposta e seguir com a opção mais conservadora, sem bloquear.
