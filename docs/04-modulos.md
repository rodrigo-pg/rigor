# 04 — Módulos de domínio

Onze módulos. O critério de corte: **cada módulo muda por um motivo de negócio** e guarda dados que só ele escreve. Plataforma (auth, banco, storage, IA, push, eventos, jobs) não é módulo de domínio.

| Módulo | Domínio | Dono das tabelas (resumo) |
| --- | --- | --- |
| `identity` | Pessoa e conta | users, user_settings, consents, devices, apple_credentials, account_deletions |
| `catalog` | Conhecimento de exercício e conteúdo | muscles, equipment_types, exercises, exercise_*, creators, creator_plans, methodology_studies, strength_standards |
| `gyms` | Ambiente onde se treina | gyms, gym_equipment, gym_plates, gym_dumbbells, weight_stack_scans |
| `programming` | O plano | training_profiles, injuries, injury_checkins, programs, program_days, program_day_exercises |
| `training` | Execução e progressão | workout_sessions, session_exercises, session_sets, exercise_progressions, exercise_estimates, personal_records, workout_summaries, form_analyses |
| `progress` | Corpo e saúde ao longo do tempo | body_metrics, progress_photos, health_daily, readiness_scores, strength_inputs, strength_scores, weekly_muscle_volume, monthly_recaps |
| `nutrition` | Alimentação | nutrition_profiles, nutrition_targets, foods, meal_plans, planned_meals, planned_meal_items, meal_logs, meal_log_items, meal_photo_analyses, nutrition_weekly_reviews, shopping_lists |
| `gamification` | Motivação individual | xp_ledger, user_levels, badges, user_badges, weekly_streaks, streak_freezes |
| `social` | Pessoas juntas | social_profiles, follows, groups, group_members, group_invites, challenges, challenge_participants, posts, post_media, comments, reactions, reports |
| `billing` | Dinheiro e acesso | billing_customers, entitlements, free_quotas, billing_events |
| `support` | Ajuda e voz do usuário | support_conversations, support_messages, feature_requests, feature_votes |

Por que essa divisão:
- `programming` (o plano: o que treinar) e `training` (a execução: quanto levantar e o que foi feito) mudam por motivos diferentes e têm ritmos diferentes. Juntos ficariam grandes demais.
- `gyms` separado de `catalog`: catálogo é conteúdo global; academia é configuração do usuário.
- `gamification` (individual) separado de `social` (entre pessoas): XP/medalhas existem sem rede social.
- Modo foco e preferências de notificação são configuração → `identity.user_settings`.

---

## identity

**Responsabilidades:** perfil (nome, @, nascimento, sexo, altura, fuso, idioma, unidade), configurações (lembretes, modo foco, privacidade), consentimentos LGPD, dispositivos para push, vinculação de conta anônima, exportação e exclusão de conta.

**Serviço público:** `getUser(userId)`, `getDemographics(userId)` (sexo, idade, altura — usado por training, progress, nutrition), `getSettings(userId)`, `hasConsent(userId, purpose)`, `listPushTokens(userId)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/me` | Perfil + flags (`isAnonymous`, `hasActiveProgram`, `premium`) |
| PATCH | `/v1/me` | Atualiza nome, @ (único), nascimento, sexo, altura, fuso, idioma |
| GET/PUT | `/v1/me/settings` | Lembretes, modo foco (apps bloqueados ficam só no aparelho), privacidade social |
| GET | `/v1/me/consents` / POST `/v1/me/consents` | Lista e registra consentimentos por finalidade |
| POST | `/v1/me/devices` | Registra token de push (`expoPushToken`, plataforma, versão do app) |
| DELETE | `/v1/me/devices/:id` | Remove token |
| POST | `/v1/auth/claim` | Migra dados de um usuário anônimo para o usuário registrado (ver 06) |
| POST | `/v1/auth/apple/credential` | Recebe `authorizationCode` do Sign in with Apple para guardar refresh token (revogação) |
| POST | `/v1/me/export` | Gera exportação (job) e envia link por e-mail |
| DELETE | `/v1/me` | Exclusão de conta (job): publica `identity.user_deletion_requested` |

**Eventos publicados:** `identity.user_registered`, `identity.user_claimed` (anon → registrado), `identity.user_deletion_requested`, `identity.profile_updated`.
**Assina:** nenhum.

---

## catalog

**Responsabilidades:** exercícios (nomes i18n, músculos primário/secundário, padrão de movimento, equipamento exigido, tipo de carga, incremento padrão, dificuldade técnica, contraindicações por região/movimento), mídias (vídeo, thumb, legendas), substituições, planos de criadores (fases, semanas, dias), estudos da metodologia, padrões de força. Conteúdo é **semeado por arquivos versionados** em `apps/api/seed/` (sem painel admin na v1).

**Serviço público:** `getExercise(id)`, `listExercisesByIds(ids)`, `findCandidates({ muscles, pattern, equipment[], excludeContraindications[], skill })`, `getSubstitutes(exerciseId)`, `getCreatorPlan(id)`, `getStrengthStandards(exerciseId, sex)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/catalog/exercises` | Busca e filtros: `q`, `muscle`, `equipment`, `onlyMyGym` (usa gyms), `downloaded` é filtro local do app |
| GET | `/v1/catalog/exercises/:id` | Detalhe: passos, músculos, mídia (URL CDN), variações |
| GET | `/v1/catalog/muscles` | Lista de grupos musculares |
| GET | `/v1/catalog/equipment-types` | Tipos de equipamento (para o onboarding e academias) |
| GET | `/v1/catalog/creator-plans` / `/:id` | Planos de criadores com fases e prévia (Premium para iniciar) |
| GET | `/v1/catalog/methodology` / `/:slug` | Princípios + estudos (referência completa, DOI) |

**Eventos:** nenhum.

---

## gyms

**Responsabilidades:** academias do usuário (uma ativa), equipamentos disponíveis, inventário de anilhas e barras, halteres, faixas de peso de máquinas (mín., máx., passo ou lista de valores), leitura de faixa de peso por foto (IA), sugestão de troca por localização (opcional, coordenadas aproximadas).

**Serviço público:** `getActiveGym(userId)`, `getGymLoadModel(gymId)` → `{ barbells, plates[], dumbbells[], stacks: Record<equipmentTypeId, number[]> , availableEquipment[] }` (insumo do arredondamento de carga).

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET/POST | `/v1/gyms` | Lista e cria (preset: `full`, `small`, `home`, `custom`) |
| GET/PATCH/DELETE | `/v1/gyms/:id` | Detalhe, renomear, excluir (não a última) |
| POST | `/v1/gyms/:id/activate` | Torna ativa |
| PUT | `/v1/gyms/:id/equipment` | Lista completa de equipamentos marcados |
| POST | `/v1/gyms/:id/equipment/custom` | Equipamento personalizado (nome + tipo de carga) |
| PUT | `/v1/gyms/:id/plates` | Anilhas (kg e quantidade por peso) e barras |
| PUT | `/v1/gyms/:id/dumbbells` | Halteres (faixa e passo, ou lista) |
| PUT | `/v1/gyms/:id/equipment/:equipmentId/stack` | Faixa de peso da máquina |
| POST | `/v1/gyms/:id/equipment/:equipmentId/stack-scan` | Envia `storagePath` da foto → 202; IA extrai valores (ver 08) |
| GET | `/v1/gyms/stack-scans/:scanId` | Status/resultado para o usuário confirmar |

**Eventos publicados:** `gyms.active_gym_changed`, `gyms.load_model_changed`.

---

## programming

**Responsabilidades:** perfil de treino (objetivo, experiência, dias/semana, dias da semana, duração, variedade 1–3), lesões e check-ins, geração do programa (divisão, exercícios, séries, faixas de reps, descanso, semana de deload), trocas permanentes, "dia planejado" para uma data, orquestração do onboarding.

**Serviço público:** `getPlannedDay(userId, date)` → dia do programa com exercícios e volume-alvo; `getActiveProgram(userId)`; `getRestrictions(userId)` → padrões de movimento proibidos/limitados; `getTrainingProfile(userId)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| POST | `/v1/onboarding` | Recebe todas as respostas; em uma transação chama os serviços públicos de identity (demografia), gyms (academia, equipamentos, anilhas) e progress (peso), grava perfil e lesões, gera o programa e publica `programming.program_generated` com as cargas informadas (training cria as estimativas a partir do evento). Retorna o programa |
| GET | `/v1/program` | Programa ativo com semanas, dias e explicação |
| POST | `/v1/program/regenerate` | Gera novo programa (com perfil atualizado) |
| POST | `/v1/program/from-creator-plan/:planId` | Inicia plano de criador (Premium) |
| GET | `/v1/program/days/:date` | Dia planejado (sem cargas) |
| POST | `/v1/program/exercises/:programDayExerciseId/replace` | Troca permanente |
| GET/PUT | `/v1/training-profile` | Objetivo, dias, duração, variedade |
| GET/POST | `/v1/injuries` | Lista e cria lesão (região, lado, gatilhos) |
| PATCH | `/v1/injuries/:id` | Atualiza / marca resolvida |
| POST | `/v1/injuries/:id/checkins` | Resposta do check-in: `better`, `same`, `worse`, `resolved` |

**Eventos publicados:** `programming.program_generated`, `programming.program_replaced`, `programming.injury_reported`, `programming.injury_updated`.
**Assina:** `training.session_completed` (avança o ponteiro do programa), `training.pain_reported` (cria/atualiza lesão), `identity.user_deletion_requested`.
**Cron:** diário — agenda check-ins de lesão vencidos (push).

---

## training

**Responsabilidades:** sessões de treino (iniciar, registrar séries, editar, trocar exercício, avaliar esforço, concluir, abandonar), **motor de progressão** (prescrição de cargas e reps via `packages/domain`), estimativas de e1RM por exercício, recordes (globais e por academia), justificativa da carga, resumo do treino por IA, análise de execução por IA, sincronização offline.

**Serviço público:** `getExerciseHistory(userId, exerciseId)`, `getRecentLoadByMuscle(userId, since)`, `countCompletedSessions(userId)`. (Programming e progress não chamam training: recebem o que precisam por evento.)

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/training/today` | Dia planejado + prescrição de cargas + prontidão + duração atual |
| POST | `/v1/training/sessions` | Inicia sessão (`clientId`, `date`, `durationMin?`, `gymId?`). Exige `requireWorkoutQuota`. Retorna sessão completa para uso offline |
| GET | `/v1/training/sessions/:id` | Sessão completa |
| POST | `/v1/training/sessions/:id/commands` | Lote de comandos offline ordenados (ver abaixo). Idempotente por `clientId` de cada comando |
| GET | `/v1/training/sessions/:id/exercises/:sessionExerciseId/rationale` | "Por que esse peso?" (dados determinísticos + texto) |
| GET | `/v1/training/sessions/:id/exercises/:sessionExerciseId/substitutes` | Alternativas com carga sugerida, filtradas por academia e lesões |
| POST | `/v1/training/sessions/:id/complete` | Conclui: recalcula estimativas, recordes, progressões; agenda resumo por IA. Retorna sessão final |
| POST | `/v1/training/sessions/:id/abandon` | Abandona |
| GET | `/v1/training/sessions/:id/summary` | Resumo (status `processing`/`ready`) |
| GET | `/v1/training/sessions` | Histórico paginado |
| GET | `/v1/training/exercises/:exerciseId/history` | Séries anteriores, e1RM ao longo do tempo, recordes |
| GET | `/v1/training/records` | Recordes (filtro por academia) |
| POST | `/v1/training/form-analyses` | Métricas de pose + quadros (storage paths) → 202 (Premium) |
| GET | `/v1/training/form-analyses/:id` | Resultado: nota, pontos fortes, ajustes, rep destacada |

**Comandos aceitos em `/commands`:** `log_set`, `update_set`, `delete_set`, `add_set`, `set_effort` (`easy`/`ideal`/`hard`), `swap_exercise` (`reason`: `busy`/`pain`/`unavailable`, `permanent: boolean`), `report_pain` (região, exercício), `skip_exercise`, `set_rest_override`. Cada um: `{ clientId, type, occurredAt, payload }`.

**Eventos publicados:** `training.session_started`, `training.session_completed` (payload: duração, volume total, séries por músculo, PRs, gymId), `training.pr_achieved`, `training.pain_reported`, `training.session_abandoned`.
**Assina:** `programming.program_generated` (cria estimativas a partir das cargas informadas no onboarding e inicializa progressões; o handler roda também de forma síncrona no fim do `POST /v1/onboarding` via `runInline` para que `GET /v1/training/today` já tenha cargas), `identity.user_deletion_requested`.
**Cron:** a cada 30 min — sessões `in_progress` há mais de 6 h → `abandoned`.

---

## progress

**Responsabilidades:** medidas corporais, fotos de progresso, dados diários de saúde (agregados), nota de prontidão, pontuação de força (geral e por grupo muscular), volume semanal por músculo (anéis), retrospectiva mensal.

**Serviço público:** `getReadiness(userId, date)`, `addBodyMetric(userId, input, tx?)`, `getLatestBodyWeight(userId)`, `getWeightTrend(userId, days)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/progress/overview` | Sequência (de gamification), anéis da semana, força, prontidão, último peso, nº de fotos |
| GET/POST | `/v1/progress/body-metrics` | Lista por tipo (`weight`, `waist`, `arm`, `thigh`, `chest`, `hips`, `body_fat`) e registra |
| DELETE | `/v1/progress/body-metrics/:id` | Remove |
| GET | `/v1/progress/photos` | Lista fotos próprias com URLs de leitura assinadas por cinco minutos. |
| POST | `/v1/progress/photos` | Recebe JPEG em base64, `pose` (front/side/back), `takenOn` e consentimento `v1`. A API grava no bucket privado `progress-photos`, sem emitir credenciais de escrita ao app. |
| DELETE | `/v1/progress/photos/:id` | Remove do banco e do storage |
| POST | `/v1/health/daily` | Agregados diários vindos do aparelho (sono, VFC, FC repouso, passos, peso) |
| GET | `/v1/progress/readiness?from&to` | Notas e componentes |
| GET | `/v1/progress/strength` | Pontuação geral, por músculo, histórico |
| GET | `/v1/progress/recaps/:yyyymm` | Retrospectiva mensal (slides) |

**Eventos publicados:** `progress.body_weight_recorded`, `progress.recap_ready`.
**Assina:** `training.session_completed` (volume semanal por músculo e estimativas atualizadas dos exercícios da sessão → recalcula força), `training.pr_achieved`, `identity.user_deletion_requested`. Progress mantém sua própria cópia das estimativas que usa (`strength_inputs`), sem chamar training.
**Cron:** diário 05:00 no fuso do usuário — calcula prontidão; dia 1 de cada mês — gera retrospectiva (job) e push.

---

## nutrition

**Responsabilidades:** perfil e metas (dia de treino/descanso), base de alimentos (TACO + Open Food Facts por código de barras + alimentos do usuário), cardápio diário por IA, troca de refeição, registro de refeições (foto, busca, código de barras), análise de foto por IA, ajuste semanal, lista de compras.

**Serviço público:** nenhum consumido por outros na v1.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET/PUT | `/v1/nutrition/profile` | Modo (`surplus`/`maintain`/`deficit`), refeições/dia, restrições, estilos de alimentação |
| GET | `/v1/nutrition/targets?date` | Metas do dia (treino ou descanso) |
| GET | `/v1/nutrition/days/:date` | Painel do dia: metas, consumido, refeições planejadas e registradas |
| POST | `/v1/nutrition/meal-plans` | Gera cardápio para um período (job, Premium) |
| GET | `/v1/nutrition/meal-plans/:date` | Cardápio do dia |
| POST | `/v1/nutrition/planned-meals/:id/swap` | Gera alternativa equivalente |
| GET | `/v1/nutrition/foods?q=` / `/v1/nutrition/foods/barcode/:ean` | Busca e código de barras |
| POST | `/v1/nutrition/meal-photos/upload-url` | URL assinada (bucket `meal-photos`) |
| POST | `/v1/nutrition/meal-photos/analyze` | `storagePath`, `mealSlot` → 202 (Premium) |
| GET | `/v1/nutrition/meal-photos/:analysisId` | Itens reconhecidos com gramas, kcal, macros e confiança |
| POST | `/v1/nutrition/meal-logs` | Salva refeição (itens confirmados/ajustados) |
| PATCH/DELETE | `/v1/nutrition/meal-logs/:id` | Edita/remove |
| GET | `/v1/nutrition/weekly-reviews/latest` | Ajuste semanal (tendência de peso, decisão) |
| POST | `/v1/nutrition/weekly-reviews/:id/accept` | Aceita ou mantém |
| GET | `/v1/nutrition/shopping-lists/:weekStart` | Lista de compras; PATCH marca itens |

**Eventos publicados:** `nutrition.meal_logged`.
**Assina:** `training.session_completed` (marca dia como treino, sugere pós-treino), `progress.body_weight_recorded`, `identity.user_deletion_requested`.
**Cron:** semanal (segunda 06:00 local) — revisão semanal; diário — gera cardápio do dia seguinte se o usuário usa cardápio.

---

## gamification

**Responsabilidades:** XP (livro-razão), níveis, medalhas, sequência semanal, proteções de sequência.

**Serviço público:** `getStreak(userId)`, `getLevel(userId)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/gamification/summary` | Nível, XP, próximo nível, sequência, proteções |
| GET | `/v1/gamification/badges` | Todas as medalhas com progresso |
| POST | `/v1/gamification/streak-freezes/use` | Usa proteção na semana corrente |

**Eventos publicados:** `gamification.level_up`, `gamification.badge_earned`, `gamification.streak_at_risk`.
**Assina:** `training.session_completed`, `training.pr_achieved`, `identity.user_deletion_requested`.
**Cron:** quinta 18:00 local — risco de sequência (push); domingo 23:59 local — fecha a semana.

---

## social

**Responsabilidades:** perfil social (@, avatar, privacidade), seguir, grupos (convite por link), sugestão de grupo da mesma academia, desafios (início/fim, métrica, ranking), feed (posts de recorde/treino/foto), comentários, reações, denúncias, modelos de compartilhamento.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/social/feed` | Feed paginado (seguindo + grupos) |
| POST | `/v1/social/posts` | Cria post (`kind`: `pr`/`workout`/`photo`/`text`, refs, mídia) |
| DELETE | `/v1/social/posts/:id` | Remove |
| POST/DELETE | `/v1/social/posts/:id/reactions` | Reage / remove |
| GET/POST | `/v1/social/posts/:id/comments` | Lista e comenta |
| POST | `/v1/social/reports` | Denuncia post/comentário/usuário |
| GET/POST | `/v1/social/groups` | Meus grupos / cria |
| GET | `/v1/social/groups/suggested` | Grupo da academia (match por nome normalizado + localização aproximada) |
| GET | `/v1/social/groups/:id` | Detalhe, membros, desafio ativo |
| POST | `/v1/social/groups/:id/invites` | Gera link de convite |
| POST | `/v1/social/invites/:code/accept` | Entra no grupo |
| POST | `/v1/social/groups/:id/leave` | Sai |
| POST | `/v1/social/groups/:id/challenges` | Cria desafio (`metric`: sessões, volume, PRs; `target`, datas) |
| GET | `/v1/social/challenges/:id` | Ranking e progresso |
| POST/DELETE | `/v1/social/follows/:userId` | Seguir / deixar de seguir |
| GET/PATCH | `/v1/social/profile` | Perfil social e privacidade |

**Eventos publicados:** `social.post_created`, `social.comment_created`.
**Assina:** `training.session_completed` (progresso em desafios; post automático se o usuário optou), `training.pr_achieved`, `identity.user_deletion_requested`.
**Cron:** de hora em hora — fecha desafios vencidos e notifica; dia 1 — rankings mensais.

---

## billing

**Responsabilidades:** vínculo usuário ↔ RevenueCat, estado da assinatura (entitlement `premium`), cota de treinos grátis por região, webhooks, guardas de acesso. Detalhes em [07-pagamentos.md](07-pagamentos.md).

**Serviço público:** `isPremium(userId)`, `assertCanStartWorkout(userId)`, `getStatus(userId)`.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/v1/billing/status` | `{ premium, expiresAt, willRenew, trial, store, freeQuota: { limit, used, remaining } }` |
| POST | `/v1/billing/sync` | Força leitura do RevenueCat (após compra/restauração) |
| POST | `/v1/billing/region` | Grava a região de cobrança na primeira vez (storefront) |
| POST | `/v1/billing/webhooks/revenuecat` | Webhook (auth por header) |

**Eventos publicados:** `billing.entitlement_changed`.
**Assina:** `training.session_completed` (consome cota), `identity.user_claimed` (alias no RevenueCat), `identity.user_deletion_requested`.

---

## support

**Responsabilidades:** conversa de suporte com assistente de IA (com envio de foto), handoff para humano (helpdesk externo — decisão em aberto), sugestões de funcionalidade com votos e status.

**Endpoints**
| Método | Rota | Descrição |
| --- | --- | --- |
| GET/POST | `/v1/support/conversations` | Conversa atual / abre nova |
| GET/POST | `/v1/support/conversations/:id/messages` | Mensagens; enviar texto e/ou `storagePath` de imagem |
| POST | `/v1/support/conversations/:id/handoff` | Pede atendimento humano |
| POST | `/v1/support/webhooks/helpdesk` | Respostas do atendente (auth por segredo) |
| GET/POST | `/v1/support/feature-requests` | Lista (ordenação: votos/status) e cria |
| POST/DELETE | `/v1/support/feature-requests/:id/vote` | Vota / remove voto |

**Eventos:** nenhum publicado. **Assina:** `identity.user_deletion_requested`.

---

## Catálogo de eventos

| Evento | Publicado por | Assinantes |
| --- | --- | --- |
| `identity.user_registered` | identity | billing (cria customer), gamification (inicia nível), social (perfil) |
| `identity.user_claimed` | identity | billing (alias RevenueCat) |
| `identity.user_deletion_requested` | identity | todos os módulos (apagam seus dados); identity apaga por último |
| `programming.program_generated` | programming | training (estimativas e progressões iniciais) |
| `programming.injury_reported` | programming | — (consulta síncrona por training) |
| `training.session_completed` | training | programming, progress, nutrition, gamification, social, billing |
| `training.pr_achieved` | training | progress, gamification, social |
| `training.pain_reported` | training | programming |
| `progress.body_weight_recorded` | progress | nutrition |
| `progress.recap_ready` | progress | — (push via plataforma) |
| `gamification.level_up` / `badge_earned` | gamification | — (push) |
| `billing.entitlement_changed` | billing | — (push "Bem-vindo ao Premium") |

## Mapa de dependências síncronas (quem chama quem)

```
programming → catalog, gyms, identity, progress(addBodyMetric, getLatestBodyWeight)
training    → programming, catalog, gyms, identity, progress(getReadiness), billing(assertCanStartWorkout)
progress    → identity, catalog(strength standards), gamification(getStreak)
nutrition   → identity, progress(getWeightTrend), programming(getTrainingProfile)
social      → identity, gyms(getActiveGym)
gamification→ identity
billing     → identity
support     → identity
```
Sem ciclos: se surgir necessidade de ciclo, resolver com evento.
