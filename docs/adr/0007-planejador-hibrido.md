# 0007 — Planejador híbrido (musculação, calistenia, cardio, mobilidade)

**Estado:** Aceito. As regras precisam de validação de um profissional de educação física antes do lançamento.

## Contexto

O Rigor montava só treinos de musculação. Parte do público combina musculação com cardio, calistenia e alongamento ("atleta híbrido") e quer um plano que organize tudo na mesma semana, sem uma parte atrapalhar a outra.

## Decisão

- O onboarding ganha a etapa `modalidades`: a pessoa marca o que entra na rotina (`strength`, `calisthenics`, `cardio`, `mobility`), escolhe a prioridade e o tipo de cardio (`run`, `bike`, `swim`, `row`, `walk`). Os campos são opcionais em `OnboardingInput`; sem eles o plano é o de musculação de antes.
- O motor determinístico (`packages/domain/src/hybrid.ts`) distribui os dias: quantos de força, de cardio e de mobilidade (pela prioridade), qual é intervalado, onde entra cardio leve depois da musculação e o bloco de mobilidade. As regras e as fontes estão em `docs/09-regras-e-algoritmos.md` §9.
- `TrainingDay` ganha `blocks` (cardio ou mobilidade) depois dos exercícios. Uma sessão registra cada bloco com o comando `log_block` (minutos, esforço 1–10 e distância opcional) em `Session.blockLogs`. Um dia só de cardio ou mobilidade pode ser concluído sem séries.
- Os blocos de cardio progridem pelo esforço do último registro do mesmo bloco (±10% do tempo, −30% na semana de recuperação), no mesmo espírito da progressão de carga.
- Calistenia usa os exercícios de peso do corpo do catálogo e os equipamentos de barra, banco e elástico que a pessoa tiver.

## Consequências

Plano e sessão continuam em JSON (`programs.program`, `sessions.data`), então não há migração de banco. Clientes antigos ignoram `blocks`. A API valida `log_block` e aceita sessões sem exercícios quando o dia tem blocos. Sem integração de saúde, o cardio é registrado à mão. A progressão de calistenia por variação, o acompanhamento semanal de cardio e mobilidade e os estudos de Robineau 2016, Wewege 2017, Behm 2016, Afonso 2021 e Kotarsky 2018 entraram na segunda entrega (`docs/09` §9). Os DOIs foram informados de memória e precisam ser conferidos antes do lançamento.

Terceira entrega: troca de rotina pelo Perfil (`PUT /v1/program/routine`, bloqueada com treino em andamento), "Pular hoje" para blocos (`skip_block`), ajuste de tempo que encaixa cardio e mobilidade (`fitDay`), resumo e story com minutos e distância em dias de cardio e abas de Mobilidade e Cardio na biblioteca.
