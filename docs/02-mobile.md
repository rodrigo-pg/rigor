# 02 — App mobile (Expo + React Native + TypeScript)

## Bibliotecas

| Necessidade | Escolha |
| --- | --- |
| Base | Expo SDK estável, **development build** (não Expo Go), New Architecture ligada |
| Navegação | `expo-router` (rotas por arquivo, typed routes) |
| Estado de servidor | `@tanstack/react-query` |
| Estado local/global | `zustand` (pequenas stores por feature) |
| Persistência local | `react-native-mmkv` (cache do React Query, stores, fila offline) |
| Formulários | `react-hook-form` + `zod` (`@hookform/resolvers`) |
| Cliente da API | `@elysiajs/eden` (Treaty) com `import type { App } from '@rigor/api'` |
| Auth | `@supabase/supabase-js` (sessão em `expo-secure-store`), `expo-apple-authentication`, `@react-native-google-signin/google-signin` |
| Assinaturas | `react-native-purchases` (+ `react-native-purchases-ui` opcional) |
| Câmera | `react-native-vision-camera` (foto de refeição, faixa de peso, gravação de execução e frame processors para pose) |
| Pose (análise de execução) | plugin de frame processor de detecção de pose (MediaPipe/ML Kit) — avaliar no M7 e registrar ADR |
| Imagens | `expo-image`, `expo-image-manipulator` (redimensionar/comprimir antes do upload) |
| Vídeo | `expo-video`; download offline com `expo-file-system` |
| Saúde | `react-native-health` (HealthKit) e `react-native-health-connect` (Android) atrás de uma interface única |
| Notificações | `expo-notifications` |
| Listas | `@shopify/flash-list` |
| Animação/gestos | `react-native-reanimated`, `react-native-gesture-handler`, `@gorhom/bottom-sheet` |
| Ícones | `lucide-react-native` (traço 1,75) encapsulado em `ui/Icon`; símbolo e logos da marca como SVG próprios de `docs/design/marca/logos` |
| SVG/gráficos | `react-native-svg` (anéis, barras, régua) — componentes próprios, sem lib de gráficos pesada |
| i18n | `i18next` + `react-i18next` com catálogos de `packages/i18n`, `expo-localization` |
| Erros/analytics | `@sentry/react-native`, `posthog-react-native` |
| Testes | `jest-expo` + `@testing-library/react-native`; E2E com Maestro |

Fontes: Barlow Condensed (600/700) e Inter (400/500/600) carregadas com `expo-font` a partir de `packages/design-tokens`.

## Estrutura de pastas

```
apps/mobile/
├─ app/                          # SÓ rotas (arquivos finos que importam telas de src/features)
│  ├─ _layout.tsx                # providers globais
│  ├─ index.tsx                  # redireciona: sem sessão → (onboarding); com programa → (tabs)/hoje
│  ├─ (onboarding)/
│  │  ├─ _layout.tsx
│  │  ├─ bem-vindo.tsx  objetivo.tsx  experiencia.tsx  sobre-voce.tsx  rotina.tsx
│  │  ├─ academia.tsx  equipamentos.tsx  lesoes.tsx  cargas.tsx  saude.tsx
│  │  ├─ gerando.tsx  plano.tsx  ciencia/index.tsx  ciencia/[principio].tsx  conta.tsx
│  ├─ (auth)/entrar.tsx           # "Já tenho conta"
│  ├─ (tabs)/
│  │  ├─ _layout.tsx             # 6 abas: Hoje, Treinos, Dieta, Progresso, Social, Perfil; barra "Voltar ao treino" acima das abas
│  │  ├─ hoje/index.tsx
│  │  ├─ alimentacao/index.tsx
│  │  ├─ treinos/index.tsx  treinos/planos/index.tsx  treinos/planos/[id].tsx  treinos/exercicio/[id].tsx
│  │  ├─ progresso/index.tsx  progresso/forca.tsx  progresso/prontidao.tsx  progresso/medidas.tsx  progresso/fotos.tsx
│  │  ├─ social/index.tsx  social/grupos.tsx  social/grupo/[id].tsx  social/nivel.tsx
│  │  └─ perfil/index.tsx  perfil/academias/index.tsx  perfil/academias/[id].tsx  perfil/sugestoes.tsx  perfil/suporte.tsx  perfil/metodologia.tsx
│  ├─ treino/[sessionId]/        # fluxo de treino em tela cheia (fora das abas)
│  │  ├─ index.tsx  descanso.tsx  esforco.tsx  trocar.tsx  recorde.tsx  resumo.tsx
│  ├─ nutricao/                  # setup e telas cheias
│  │  ├─ meta.tsx  preferencias.tsx  cardapio.tsx  camera.tsx  refeicao/[id].tsx  semana.tsx  compras.tsx
│  ├─ analise-execucao/gravar.tsx  analise-execucao/[id].tsx
│  ├─ retrospectiva/[mes].tsx
│  ├─ compartilhar/[tipo].tsx  editor-story.tsx
│  └─ (modals)/                  # presentation: 'modal' / formSheet
│     ├─ porque-carga.tsx  anilhas.tsx  ajustar-treino.tsx  sequencia.tsx
│     ├─ paywall.tsx  assinatura-ativa.tsx  check-in-lesao.tsx  modo-foco.tsx
├─ src/
│  ├─ features/
│  │  ├─ auth/  onboarding/  program/  workout/  catalog/  gyms/  progress/  health/
│  │  ├─ nutrition/  gamification/  social/  billing/  support/  profile/  share/
│  │  └─ <feature>/
│  │     ├─ screens/        # componentes de tela (default export usado pela rota)
│  │     ├─ components/     # componentes da feature
│  │     ├─ api/            # hooks React Query (useXQuery, useYMutation) + query keys
│  │     ├─ store/          # zustand da feature, se precisar
│  │     ├─ hooks/  utils/  schemas.ts  types.ts
│  │     └─ index.ts        # API pública da feature (o que outras features podem usar)
│  ├─ ui/                   # design system: Screen, Text, Display, Button, Card, Chip, Option, Field,
│  │                        #   Ring, Bars, Sheet, Toggle, Avatar, ProgressSegments, NumberWithUnit, Placeholder
│  ├─ lib/
│  │  ├─ api.ts             # cliente Eden com interceptor de auth e tratamento de erro
│  │  ├─ supabase.ts  query-client.ts  storage.ts (mmkv)  purchases.ts  analytics.ts  sentry.ts
│  │  ├─ i18n.ts  format.ts (kg, vírgula decimal, "4 × 8", datas)  upload.ts  offline-queue.ts
│  ├─ theme/                # re-exporta tokens; useTheme(); tema escuro padrão, claro opcional
│  └─ test/                 # utilitários de teste, mocks de API (msw), factories
├─ app.config.ts            # config dinâmica por ambiente (bundle ids, plugins, schemes)
├─ eas.json
└─ metro.config.js          # monorepo
```

### Regras de dependência
- `app/*` só importa `src/features/*/screens` e componentes de layout. Nada de lógica em arquivos de rota.
- Uma feature só importa outra pelo `index.ts` dela. `ui/` e `lib/` não importam features.
- Componentes de `ui/` não conhecem dados da API (recebem props).

## Boas práticas

### Dados
- **Todo acesso à API passa por hooks em `features/*/api`.** Componentes nunca chamam `api.*` diretamente.
- Query keys centralizadas por feature (`workoutKeys.session(id)`). Invalidação explícita após mutações.
- React Query persistido em MMKV (`persistQueryClient`) para abrir o app offline com o último estado.
- Erros da API têm formato único (`{ error: { code, message, details } }`); `lib/api.ts` converte em `ApiError` tipado. Mensagens de erro vêm de `i18n` pelo `code`.
- Validar entradas de formulário com os mesmos schemas `zod` usados para montar o payload.

### Treino offline (requisito)
A academia costuma ter sinal ruim. O treino em andamento **funciona 100% offline**:
1. Ao iniciar, o app baixa a sessão completa (exercícios, prescrições, alternativas de troca, anilhas da academia) e guarda em uma store `workoutStore` persistida em MMKV.
2. Cada ação (registrar série, editar carga, avaliar esforço, trocar exercício, concluir) vira um **comando** com `clientId` (uuid v7) e `occurredAt`, aplicado na store imediatamente (UI otimista) e enfileirado em `offline-queue`.
3. A fila envia em ordem quando há rede; a API é **idempotente por `clientId`**.
4. Cálculos que o usuário precisa na hora (anilhas por lado, próxima carga se ele mudar o peso) usam `packages/domain` no próprio app.
5. Conflito: o servidor é a fonte da verdade ao concluir a sessão; o app substitui o estado local pela resposta de `complete`.

### UI e design
- Cada tela é implementada a partir da imagem e do HTML em `docs/design/` (medidas exatas). Só usar tokens de `packages/design-tokens` (nada de hex solto). Tema escuro é o padrão.
- Títulos em Barlow Condensed caixa alta via `<Display>`; números de treino com `fontVariant: ['tabular-nums']` via `<NumberWithUnit>`.
- Uma ação primária vermelha por tela.
- Alvos de toque ≥ 44 pt; `accessibilityLabel` em botões só com ícone; `accessibilityRole` correto; suportar Dynamic Type até 130% sem quebrar o layout das telas de treino.
- Bottom sheets (`@gorhom/bottom-sheet`) para "Por que esse peso?", anilhas, proteção de sequência.
- Listas com `FlashList`; imagens com `expo-image` e `recyclingKey`.
- Haptics leves ao registrar série e ao bater recorde.
- Manter a tela acesa durante o treino (`expo-keep-awake`).

### Performance
- Evitar re-render da tela de treino: seletores finos no zustand, `React.memo` nas linhas de série.
- Telas pesadas (gráficos) com `InteractionManager`/`Suspense`.
- Vídeos de exercício: streaming com cache; download offline opcional por exercício ou por plano.
- Monitorar startup e frames com Sentry Performance.

### Câmera e uploads
- Foto de refeição/faixa de peso: capturar, redimensionar para no máx. 1536 px no maior lado, JPEG qualidade 0,8, remover EXIF de localização, pedir URL assinada à API, enviar, então chamar o endpoint de análise com o `storagePath`.
- Vídeo de execução: gravar até 60 s, extrair keypoints de pose no aparelho e enviar **métricas + 3 quadros-chave**, não o vídeo inteiro (economia e privacidade). Vídeo completo só se o usuário escolher salvar.

### Saúde
- Interface `HealthProvider` com implementações iOS (HealthKit) e Android (Health Connect). Lê sono, VFC (HRV), FC de repouso, peso; escreve treinos concluídos.
- Sincronizar ao abrir o app e em background fetch; enviar agregados diários para `POST /health/daily` (nunca amostras brutas).

### Assinaturas
- `Purchases.configure` no boot com a chave pública da plataforma; após login, `Purchases.logIn(userId)`.
- O app usa o RevenueCat para **comprar e restaurar**; para **liberar recursos**, usa o estado de `GET /billing/status` (fonte da verdade no servidor), atualizado após a compra.

### Navegação e deep links
- Scheme `rigor://`; universal links `https://rigor.app/*` (domínio a definir).
- Deep links: `rigor://treino/hoje`, `rigor://grupo/{id}/convite/{code}`, `rigor://check-in-lesao/{injuryId}`.

### Qualidade
- Biome para lint/format; `tsc --noEmit` no CI.
- Teste de componente para cada componente de `ui/`; teste de tela para os caminhos críticos (onboarding, treino, paywall).
- Maestro: fluxos E2E "onboarding → plano → primeiro treino", "registrar série offline e sincronizar", "comprar assinatura (sandbox)".

## Componentes de acabamento (dez/2026)
- `Skeleton`/`SkeletonCard` e `Loading`: carregamento com shimmer no lugar do conteúdo (sem tela em branco nem spinner com texto).
- `SelectField`: uma escolha entre muitas opções abre uma folha inferior com a lista (tipo de refeição, grupo muscular, academia, unidade do suplemento, lugar do treino).
- `Card callout`: destaque informativo com superfície elevada e borda vermelha à esquerda (substitui os antigos cartões azuis).
- `DailyTiles` (Hoje): garrafa de água que enche com o progresso e "+ 250 ml"; cápsulas dos suplementos do dia.
