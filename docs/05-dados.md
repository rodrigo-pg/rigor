# 05 — Modelo de dados

Postgres (Supabase) via Drizzle. Cada módulo declara suas tabelas em `modules/<m>/schema.ts`; `platform/db/schema.ts` só reexporta tudo para o drizzle-kit.

## Convenções

- Nomes em `snake_case`, tabelas no plural. Schema `public` (exceto `auth.*`, que é do Supabase).
- `id uuid primary key` (UUID v7 gerado na API). `created_at timestamptz not null default now()`, `updated_at timestamptz` atualizado pela aplicação.
- `user_id uuid not null references auth.users(id) on delete cascade` em toda tabela de dado do usuário + índice.
- Pesos `numeric(6,2)` em kg; distâncias/medidas `numeric(6,1)` em cm; energia `integer` kcal; macros `numeric(6,1)` g.
- Enums como `text` + `check` (mais fácil de evoluir) e espelhados em `packages/shared-types`.
- Textos de catálogo com i18n em `jsonb` `{ "pt-BR": "...", "en": "...", "es": "..." }`.
- **Chaves estrangeiras entre módulos**: permitidas só para `auth.users` e para tabelas de **referência imutável** do `catalog` (ex.: `exercise_id`). Nunca FK de um módulo para dados mutáveis de outro módulo (usa-se o id sem FK + consistência por evento).
- RLS ligada em todas as tabelas, sem políticas (ver 01).

Legenda: **PK** chave primária, **U** único, **IX** índice, **FK** chave estrangeira.

---

## Plataforma

| Tabela | Colunas principais |
| --- | --- |
| `outbox_events` | id PK, type, user_id, payload jsonb, occurred_at, status (`pending`/`dispatched`/`dead`), attempts int, next_attempt_at, last_error. IX (status, next_attempt_at) |
| `processed_events` | event_id, handler text, processed_at. PK (event_id, handler) |
| `jobs` | id PK, type, payload jsonb, status (`queued`/`running`/`done`/`failed`/`dead`), run_at, attempts, max_attempts, dedupe_key U (parcial onde status in queued/running), locked_at, locked_by, last_error, created_at |
| `idempotency_keys` | key, user_id, route, response_status, response_body jsonb, created_at. PK (user_id, key). Limpeza após 48 h |
| `ai_requests` | id PK, user_id, feature (`workout_summary`, `meal_photo`, `stack_scan`, `form_feedback`, `meal_plan`, `support`, `rationale_text`), model, prompt_version, input_tokens, output_tokens, cost_usd numeric(10,5), latency_ms, status, error, created_at. IX (user_id, created_at), IX (feature, created_at) |

---

## identity

| Tabela | Colunas |
| --- | --- |
| `users` | id PK = auth.users.id, display_name, handle U (citext, 3–20, `[a-z0-9._]`), birth_date date, sex (`male`/`female`/`other`), height_cm numeric(5,1), timezone text (IANA, default `America/Sao_Paulo`), locale (`pt-BR`/`en`/`es`), unit_system (`metric`/`imperial`), is_anonymous bool, registered_at, deleted_at |
| `user_settings` | user_id PK, workout_reminders bool, reminder_time time, focus_mode_enabled bool, focus_mode_auto bool, focus_mode_allow_on_rest bool, social_visibility (`private`/`followers`/`public`), auto_post_prs bool, show_handle_on_share bool, updated_at |
| `consents` | id PK, user_id, purpose (`terms`, `privacy`, `health_data`, `progress_photos`, `ai_processing`, `marketing`), granted bool, version text, granted_at, revoked_at. IX (user_id, purpose) |
| `devices` | id PK, user_id, expo_push_token U, platform (`ios`/`android`), app_version, last_seen_at |
| `apple_credentials` | user_id PK, refresh_token_encrypted bytea, created_at (para revogar no Sign in with Apple ao excluir conta) |
| `account_deletions` | id PK, user_id, requested_at, completed_at, status, modules_done text[] |
| `data_exports` | id PK, user_id, status, storage_path, requested_at, ready_at, expires_at |

---

## catalog (referência, semeada)

| Tabela | Colunas |
| --- | --- |
| `muscles` | id text PK (`chest`, `upper_back`, `lats`, `shoulders_front`, `shoulders_side`, `shoulders_rear`, `biceps`, `triceps`, `forearms`, `quads`, `hamstrings`, `glutes`, `calves`, `abs`, `lower_back`, `adductors`), group (`chest`/`back`/`legs`/`shoulders`/`arms`/`core`), name jsonb |
| `movement_patterns` | id text PK (`squat`, `hinge`, `lunge`, `horizontal_push`, `vertical_push`, `horizontal_pull`, `vertical_pull`, `elbow_flexion`, `elbow_extension`, `lateral_raise`, `calf_raise`, `core_flexion`, `carry`…), name jsonb |
| `equipment_types` | id text PK (`barbell`, `dumbbells`, `adjustable_bench`, `squat_rack`, `smith`, `leg_press_45`, `lat_pulldown`, `cable_crossover`, `seated_row`, `leg_extension`, `leg_curl`, `hack_machine`, `pec_deck`, `kettlebell`, `bands`, `pullup_bar`…), name jsonb, load_kind (`plates`/`stack`/`dumbbell`/`fixed`/`bodyweight`/`band`), default_stack jsonb, presets text[] (`full`/`small`/`home`) |
| `exercises` | id PK, slug U, name jsonb, aliases text[], pattern_id FK, load_kind, primary_muscles text[], secondary_muscles text[], equipment_required text[] (todos obrigatórios), equipment_any text[] (pelo menos um), skill_level 1–3, is_compound bool, unilateral bool, default_rep_range int4range, default_rest_sec int, bar_weight_kg numeric (para barra fixa/EZ), contraindications jsonb (`[{ region: 'shoulder', triggers: ['overhead'] }]`), instructions jsonb (passos), tips jsonb, form_analysis_supported bool, is_active bool |
| `exercise_media` | id PK, exercise_id FK, kind (`video`/`thumbnail`/`loop`), storage_path, cdn_url, duration_sec, size_bytes, locale, coach_name |
| `exercise_substitutions` | exercise_id FK, substitute_id FK, similarity 0–1. PK (exercise_id, substitute_id) |
| `exercise_ratios` | from_exercise_id, to_exercise_id, ratio numeric(4,3) (estimar carga inicial de um exercício a partir de outro). PK composta |
| `creators` | id PK, name, bio jsonb, avatar_url, is_fictional bool (conteúdo de exemplo) |
| `creator_plans` | id PK, creator_id FK, slug U, title jsonb, summary jsonb, goal, weeks int, days_per_week int, session_min int, cover_url, preview_video_url, is_premium bool, is_active bool |
| `creator_plan_phases` | id PK, plan_id FK, order, title jsonb, description jsonb, week_from, week_to |
| `creator_plan_days` | id PK, plan_id FK, day_index, title jsonb, focus_muscles text[] |
| `creator_plan_day_exercises` | id PK, plan_day_id FK, order, exercise_id FK, sets int, rep_range int4range, rest_sec int, notes jsonb |
| `methodology_studies` | id PK, slug U, order, principle jsonb, summary jsonb, how_we_apply jsonb, citation text, doi text, url text |
| `strength_standards` | exercise_id FK, sex, bodyweight_min numeric, bodyweight_max numeric, beginner_kg, novice_kg, intermediate_kg, advanced_kg, elite_kg, source text. PK (exercise_id, sex, bodyweight_min). **Valores definidos pelo profissional da metodologia** |

---

## gyms

| Tabela | Colunas |
| --- | --- |
| `gyms` | id PK, user_id, name, preset, is_active bool (único ativo por usuário: índice único parcial `where is_active`), approx_lat numeric(6,3), approx_lng numeric(6,3) (opcional, arredondado ~100 m), created_at |
| `gym_equipment` | id PK, gym_id FK, equipment_type_id FK (catálogo de referência) null para personalizado, custom_name text (personalizado), load_kind, available bool, stack_values numeric[] (valores possíveis em kg, ordenados), stack_source (`default`/`manual`/`photo`), notes |
| `gym_plates` | gym_id FK, weight_kg numeric(5,2), pairs int. PK (gym_id, weight_kg) |
| `gym_barbells` | id PK, gym_id FK, kind (`olympic`/`womens`/`ez`/`fixed`), weight_kg |
| `gym_dumbbells` | gym_id PK FK, min_kg, max_kg, step_kg, extra_values numeric[] |
| `weight_stack_scans` | id PK, user_id, gym_equipment_id, storage_path, status (`processing`/`ready`/`failed`/`confirmed`), detected_values numeric[], detected_unit, confidence numeric(3,2), ai_request_id, created_at |

---

## programming

| Tabela | Colunas |
| --- | --- |
| `training_profiles` | user_id PK, goal (`hypertrophy`/`strength`/`fat_loss`/`health`), experience (`new`/`lt1y`/`1to3y`/`gt3y`), days_per_week 2–6, weekdays int[] (0=dom…6), session_min (30/45/60/75/90), variety 1–3, effort_preference (`standard`), updated_at |
| `injuries` | id PK, user_id, region (`shoulder`/`elbow`/`wrist`/`neck`/`lower_back`/`hip`/`knee`/`ankle`), side (`left`/`right`/`both`/`na`), triggers text[] (`overhead`, `push`, `pull`, `deep_flexion`, `impact`, `load_axial`…), status (`active`/`improving`/`resolved`), severity 1–3, started_at, next_checkin_at, resolved_at, notes |
| `injury_checkins` | id PK, injury_id FK, answer (`better`/`same`/`worse`/`resolved`), created_at |
| `programs` | id PK, user_id, source (`generated`/`creator_plan`), creator_plan_id, split (`full_body`/`upper_lower`/`ppl`/`ppl_ul`/`bro`/`custom`), weeks int, deload_week int, start_date date, status (`active`/`completed`/`replaced`), current_week int, next_day_index int, rationale jsonb (textos curtos), generator_version text, created_at. Índice único parcial (user_id) where status='active' |
| `program_days` | id PK, program_id FK, day_index, label (`A`/`B`/…), title jsonb, focus_muscles text[], weekday int null |
| `program_day_exercises` | id PK, program_day_id FK, order, slot_role (`main`/`secondary`/`accessory`), exercise_id FK(catalog), sets int, rep_min int, rep_max int, rep_mode (`fixed`/`range`), target_rir int (alvo), rest_sec int, superset_group int null, replaced_from_id null, notes jsonb |
| `program_week_overrides` | program_id FK, week int, volume_multiplier numeric(3,2), load_multiplier numeric(3,2), is_deload bool. PK (program_id, week) |

---

## training

| Tabela | Colunas |
| --- | --- |
| `workout_sessions` | id PK (= clientId do app), user_id, program_id, program_day_id, gym_id, date date (local), status (`in_progress`/`completed`/`abandoned`), started_at, ended_at, duration_target_min, readiness_score int null, focus_mode bool, total_volume_kg numeric(10,1), total_sets int, xp_awarded int, notes, counts_for_quota bool |
| `session_exercises` | id PK, session_id FK, order, exercise_id, program_day_exercise_id null, slot_role, prescription jsonb (ver abaixo), swapped_from_exercise_id null, swap_reason null, effort (`easy`/`ideal`/`hard`) null, skipped bool, pain_reported bool |
| `session_sets` | id PK (= clientId), session_exercise_id FK, set_index, kind (`warmup`/`working`/`dropset`/`backoff`), target_load_kg, target_reps, load_kg, reps, rir int null, completed bool, completed_at, edited bool |
| `session_commands` | client_id PK, session_id, type, payload jsonb, occurred_at, applied_at (log de idempotência dos comandos offline) |
| `exercise_progressions` | user_id, exercise_id, current_load_kg, rep_target int, rep_min int, rep_max int, consecutive_success int, consecutive_fail int, last_effort, last_session_id, updated_at. PK (user_id, exercise_id) |
| `exercise_estimates` | user_id, exercise_id, e1rm_kg numeric(6,2), source (`onboarding`/`session`/`ratio`/`calibration`), confidence numeric(3,2), measured_at. PK (user_id, exercise_id) + tabela `exercise_estimate_history` (mesmas colunas + id) |
| `personal_records` | id PK, user_id, exercise_id, gym_id null (null = global), kind (`e1rm`/`heaviest`/`reps_at_load`/`volume_session`), load_kg, reps, value numeric, session_id, set_id, achieved_at. IX (user_id, exercise_id, kind, gym_id) |
| `workout_summaries` | session_id PK, status (`processing`/`ready`/`failed`), headline, body text, highlights jsonb, next_changes jsonb, ai_request_id, created_at |
| `form_analyses` | id PK, user_id, session_id null, exercise_id, status, metrics jsonb (por rep), key_frames text[] (storage paths), score int, findings jsonb (`[{ level: 'ok'|'warn', title, detail, reps: [4,5,6] }]`), ai_request_id, created_at |

`prescription` (jsonb) = `{ sets: [{ kind, targetLoadKg, targetReps, targetRir }], restSec, increment: { kind, stepKg }, platesPerSide?: number[], rationaleInputs: {...} }` — gravado ao iniciar a sessão para que "Por que esse peso?" seja reproduzível.

---

## progress

| Tabela | Colunas |
| --- | --- |
| `body_metrics` | id PK, user_id, kind (`weight`/`waist`/`arm`/`thigh`/`chest`/`hips`/`body_fat`), value numeric(6,2), unit, measured_on date, source (`manual`/`health`/`onboarding`). IX (user_id, kind, measured_on) |
| `progress_photos` | id PK, user_id, pose (`front`/`side`/`back`), storage_path, taken_on date, body_weight_kg null, created_at |
| `health_daily` | user_id, date, sleep_minutes int, hrv_ms numeric(5,1), resting_hr int, steps int, source (`healthkit`/`health_connect`). PK (user_id, date) |
| `readiness_scores` | user_id, date, score int 0–100, components jsonb (`{ sleep, hrv, rhr, load }`), recommendation (`push`/`normal`/`easy`/`rest`). PK (user_id, date) |
| `strength_inputs` | user_id, exercise_id, e1rm_kg, updated_at. PK (user_id, exercise_id) — cópia alimentada por eventos |
| `strength_scores` | id PK, user_id, computed_on date, total int, by_muscle_group jsonb (`{ chest: { score, level } … }`), bodyweight_kg |
| `weekly_muscle_volume` | user_id, week_start date, muscle_id, sets numeric(5,1), target_sets int. PK (user_id, week_start, muscle_id) |
| `monthly_recaps` | user_id, month date (dia 1), time_zone, training_version, data jsonb (métricas usadas nos slides), created_at. PK (user_id, month, time_zone). A leitura confere a versão do histórico concluído antes de reutilizar o relatório. |

---

## nutrition

| Tabela | Colunas |
| --- | --- |
| `nutrition_profiles` | user_id PK, mode (`surplus`/`maintain`/`deficit`), meals_per_day 3–6, restrictions text[] (`lactose_free`, `vegetarian`, `vegan`, `gluten_free`, `no_fish`, `no_pork`…), eating_styles text[] (`home`, `lunchbox`, `per_kilo`, `delivery`), uses_meal_plan bool, activity_level, updated_at |
| `nutrition_completed_workouts` | user_id FK (perfil nutricional, exclusão em cascata), session_id, completed_at. PK (user_id, session_id); índice (user_id, completed_at). |
| `nutrition_targets` | id PK, user_id, valid_from date, kind (`training`/`rest`), kcal int, protein_g, carbs_g, fat_g, reason (`initial`/`weekly_review`/`manual`). IX (user_id, valid_from) |
| `foods` | id PK, source (`taco`/`off`/`user`/`ai`), external_id, name jsonb, brand, ean text (IX), kcal_100g, protein_100g, carbs_100g, fat_100g, fiber_100g, default_portion_g, portions jsonb (`[{ label: '1 concha', grams: 140 }]`), owner_user_id null (alimento criado pelo usuário), search tsvector (IX GIN, com `unaccent`) |
| `meal_plans` | id PK, user_id, date, day_kind (`training`/`rest`), status (`processing`/`ready`/`failed`), kcal, protein_g, carbs_g, fat_g, ai_request_id. U (user_id, date) |
| `planned_meals` | id PK, meal_plan_id FK, slot (`breakfast`/`lunch`/`pre_workout`/`dinner`/`post_workout`/`snack`/`supper`), time_local time, title, kcal, protein_g, carbs_g, fat_g, tags text[] |
| `planned_meal_items` | id PK, planned_meal_id FK, food_id FK, grams numeric(6,1), label |
| `meal_logs` | id PK, user_id, date, slot, logged_at, source (`photo`/`search`/`barcode`/`plan`/`manual`), planned_meal_id null, photo_analysis_id null, kcal, protein_g, carbs_g, fat_g (somatório denormalizado) |
| `meal_log_items` | id PK, meal_log_id FK, food_id null, name, grams, kcal, protein_g, carbs_g, fat_g, confidence numeric(3,2) null |
| `meal_photo_analyses` | id PK, user_id (FK do perfil nutricional), path único, slot, status, result jsonb, error e created_at. |
| `nutrition_weekly_reviews` | id PK, user_id, week_start, weight_trend_kg_per_week numeric(4,2), adherence_days int, avg_protein_g, decision (`keep`/`increase`/`decrease`), delta_kcal int, message text, accepted_at |
| `shopping_lists` | id PK, user_id, week_start, items jsonb (`[{ name, quantity, unit, category, checked }]`) |

---

## gamification

| Tabela | Colunas |
| --- | --- |
| `xp_ledger` | id PK, user_id, source (`session`/`pr`/`week_complete`/`badge`/`challenge`), source_id, amount int, created_at. U (user_id, source, source_id) |
| `user_levels` | user_id PK, total_xp int, level int, updated_at |
| `badges` | id text PK, name jsonb, description jsonb, icon, rule jsonb, tier |
| `user_badges` | user_id, badge_id, earned_at, progress jsonb. PK (user_id, badge_id) |
| `weekly_streaks` | user_id PK, current_weeks int, best_weeks int, week_start date, sessions_this_week int, target_this_week int, freezes_available int (máx 2), last_evaluated_week date |
| `streak_freeze_uses` | id PK, user_id, week_start, used_at |

---

## social

| Tabela | Colunas |
| --- | --- |
| `social_profiles` | user_id PK, handle (espelho de identity, atualizado por evento), avatar_path, visibility, bio |
| `follows` | follower_id, followee_id, created_at. PK (follower_id, followee_id) |
| `groups` | id PK, name, owner_id, kind (`friends`/`gym`), gym_key text null (nome normalizado + geohash aproximado), avatar_path, member_count int, created_at |
| `group_members` | group_id FK, user_id, role (`owner`/`admin`/`member`), joined_at. PK (group_id, user_id) |
| `group_invites` | code PK (8 chars), group_id FK, created_by, expires_at, max_uses, uses |
| `challenges` | id PK, group_id FK, title, metric (`sessions`/`volume_kg`/`prs`), target numeric, starts_on, ends_on, status (`scheduled`/`active`/`finished`) |
| `challenge_participants` | challenge_id FK, user_id, progress numeric, rank int, updated_at. PK (challenge_id, user_id) |
| `posts` | id PK, author_id, kind (`pr`/`workout`/`photo`/`text`), body text, ref_session_id, ref_pr_id, visibility, gym_name null, created_at, deleted_at. IX (author_id, created_at desc) |
| `post_media` | id PK, post_id FK, storage_path, width, height |
| `comments` | id PK, post_id FK, author_id, body, created_at, deleted_at |
| `reactions` | post_id FK, user_id, kind (`fire`), created_at. PK (post_id, user_id) |
| `reports` | id PK, reporter_id, target_kind, target_id, reason, status, created_at |

---

## billing

| Tabela | Colunas |
| --- | --- |
| `billing_customers` | user_id PK, rc_app_user_id U (= user_id), billing_region text (ISO país), region_source (`storefront`/`device`), region_locked_at, created_at |
| `entitlements` | user_id PK, premium bool, product_id, store (`app_store`/`play_store`/`promotional`), period_type (`trial`/`normal`/`intro`), expires_at, will_renew bool, billing_issue bool, original_purchase_at, updated_from_event_id, updated_at |
| `free_quotas` | user_id PK, limit int (3 ou 5), used int, updated_at |
| `billing_events` | id PK (= event.id do RevenueCat), type, app_user_id, payload jsonb, received_at, processed_at, status |

---

## support

| Tabela | Colunas |
| --- | --- |
| `support_conversations` | id PK, user_id, status (`assistant`/`waiting_human`/`human`/`closed`), external_ticket_id null, created_at, updated_at |
| `support_messages` | id PK, conversation_id FK, sender (`user`/`assistant`/`agent`), agent_name null, body text, attachment_path null, created_at |
| `feature_requests` | id PK, author_id null, title, description, status (`under_review`/`planned`/`building`/`shipped`/`declined`), votes_count int, created_at |
| `feature_votes` | feature_request_id FK, user_id, created_at. PK composta |

---

## Storage

| Bucket | Acesso | Caminho | Retenção |
| --- | --- | --- | --- |
| `exercise-media` | público (CDN) | `exercises/{exerciseId}/{locale}/{file}` | permanente |
| `creator-media` | público | `creators/{planId}/{file}` | permanente |
| `avatars` | privado, URL assinada longa (7 dias) | `{userId}/{uuid}.jpg` | até excluir conta |
| `progress-photos` | privado | `{userId}/{uuid}.jpg` | até o usuário apagar |
| `meal-photos` | privado | `uploads/{yyyy-mm}/{uuid}.jpg` | Job limpa uploads não usados após a expiração do link e fotos analisadas após 90 dias; exclusão do perfil ou da conta enfileira limpeza antecipada. |
| `stack-scans` | privado | `{userId}/{uuid}.jpg` | 30 dias |
| `form-analysis` | privado | `{userId}/{analysisId}/frame-{n}.jpg` (e vídeo opcional) | 180 dias ou até apagar |
| `post-media` | privado (servido por URL assinada a quem pode ver o post) | `{userId}/{postId}/{uuid}.jpg` | até apagar o post |
| `support-attachments` | privado | `{userId}/{conversationId}/{uuid}.jpg` | 180 dias |
| `exports` | privado | `{userId}/{exportId}.zip` | 7 dias |

Fluxo de upload: app → `POST …/upload-url` (API valida tipo, tamanho máx., cria path) → API chama `createSignedUploadUrl` → app faz PUT → app confirma no endpoint do recurso com `storagePath` → API verifica que o objeto existe e pertence ao prefixo do usuário.

## Migrações e seeds

- `bun run db:generate` gera SQL em `apps/api/drizzle/`; revisar à mão (índices parciais, `citext`, `unaccent`, RLS).
- Uma migração inicial habilita extensões: `citext`, `unaccent`, `pg_trgm`.
- Script de RLS: para cada tabela nova, `alter table … enable row level security;` (teste automatizado falha se alguma tabela de `public` estiver sem RLS).
- Seeds idempotentes (upsert por `slug`/`id`): músculos, padrões, equipamentos, exercícios (arquivo YAML por exercício), substituições, razões entre exercícios, estudos, padrões de força, badges, alimentos TACO (CSV importado).
