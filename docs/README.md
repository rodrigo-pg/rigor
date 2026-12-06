# Rigor — especificação técnica

> Motivação acaba. Rigor fica.

Diário de treino de musculação com IA: monta o plano, registra cada série, calcula a próxima carga, acompanha progresso, alimentação e saúde, com camada social e gamificação. Lançamento no Brasil (pt-BR), pronto para inglês e espanhol.

## Documentos

| # | Arquivo | Conteúdo |
| --- | --- | --- |
| 00 | [00-produto.md](00-produto.md) | Visão, glossário, os 8 fluxos, regras de negócio |
| 01 | [01-arquitetura.md](01-arquitetura.md) | Stack, monorepo, ambientes, deploy, infraestrutura |
| 02 | [02-mobile.md](02-mobile.md) | Estrutura e boas práticas do app React Native (Expo) |
| 03 | [03-api.md](03-api.md) | Estrutura da API Elysia, camadas, convenções, eventos, jobs |
| 04 | [04-modulos.md](04-modulos.md) | Os 11 módulos de domínio: responsabilidades, endpoints, eventos |
| 05 | [05-dados.md](05-dados.md) | Modelo de dados completo (Postgres/Drizzle) e Storage |
| 06 | [06-auth.md](06-auth.md) | Autenticação: anônima, Apple, Google, e-mail, exclusão de conta |
| 07 | [07-pagamentos.md](07-pagamentos.md) | RevenueCat, entitlements, cota de treinos grátis |
| 08 | [08-ia.md](08-ia.md) | Usos da OpenAI, contratos, guardrails, custos |
| 09 | [09-regras-e-algoritmos.md](09-regras-e-algoritmos.md) | Motor de treino, prontidão, força, nutrição, XP |
| 10 | [10-telas-e-fluxos.md](10-telas-e-fluxos.md) | Cada tela do design → rota, dados, endpoints, estados |
| 11 | [11-qualidade-seguranca-lgpd.md](11-qualidade-seguranca-lgpd.md) | Testes, CI, observabilidade, segurança, LGPD |
| 12 | [12-plano-de-implementacao.md](12-plano-de-implementacao.md) | Marcos, tarefas e critérios de aceite |
| — | [guia-chaves.md](guia-chaves.md) | Como obter cada chave da API e do app, por ambiente (local, staging, produção) |
| — | [publicacao-lojas.md](publicacao-lojas.md) | Processo de publicação na App Store e no Google Play: build, envio, testes, ficha, privacidade, assinaturas e revisão |
| — | [design/README.md](design/README.md) | **Design das 66 telas** (PNG + HTML com medidas), tokens, logos, fontes, brand book e tom de voz |

## Decisões tomadas

| Tema | Decisão |
| --- | --- |
| Repositório | Monorepo com Bun workspaces + Turborepo: `apps/mobile`, `apps/api`, `packages/*` |
| Mobile | Expo (SDK estável mais recente no início do projeto), expo-router, TypeScript |
| API | Bun + Elysia, monólito modular por domínio, Drizzle ORM |
| Banco | Postgres do Supabase |
| Auth | Supabase Auth (anônimo, Apple, Google, e-mail com código). A API valida o JWT |
| Arquivos | Supabase Storage, buckets privados, upload por URL assinada emitida pela API |
| Contrato API↔app | Eden Treaty (tipos derivados da própria API, sem geração de código) |
| IA | OpenAI (Responses API com saída estruturada). Modelos configuráveis por variável de ambiente |
| Pagamentos | RevenueCat (App Store e Google Play), entitlement único `premium` |
| Escopo v1 | Os 8 fluxos desenhados (onboarding, motor de treino, assinatura, conteúdo, progresso/saúde, gamificação/social, perfil/suporte, alimentação) |
| Design | Pasta `docs/design/` (exportada do canvas "Rigor — telas do app" e do design system "Rigor"); tokens viram `packages/design-tokens` |

## Decisões em aberto (resolver antes do marco indicado)

| Tema | Recomendação | Até |
| --- | --- | --- |
| Atendimento humano no suporte | Helpdesk com SDK/API (ex.: Crisp ou Intercom) para os atendentes; nosso assistente de IA faz o primeiro atendimento e o handoff | M11 |
| Tabela de padrões de força | Valores definidos e assinados pelo profissional de educação física (CREF) da metodologia | M6 |
| Limites de nutrição | Pisos de calorias e regras de segurança validados por nutricionista | M8 |
| Modo foco (bloqueio de apps) | iOS exige o entitlement Family Controls aprovado pela Apple; Android exige permissão de acessibilidade/uso. Solicitar à Apple no M0 | M9 |
| Hospedagem da API | Fly.io ou Railway (container Docker `oven/bun`), região São Paulo | M0 |
| Preços | Valores do plano mensal e anual (hoje `R$ [PREÇO]` no design) | M5 |

## Glossário rápido

- **Série de trabalho:** série que conta para progressão (aquecimento não conta).
- **Esforço:** avaliação do usuário por exercício: Fácil (3+ reps na reserva), Ideal (1–2), Difícil (0 ou falhou).
- **e1RM:** carga máxima estimada para 1 repetição.
- **Mesociclo / programa:** bloco de 8 semanas com divisão de treino fixa (ex.: Superior/Inferior 4×).
- **Prontidão:** nota 0–100 do dia a partir de sono, VFC e FC de repouso.
- **Cota grátis:** treinos concluídos antes de exigir assinatura (3; 5 na América do Sul).
