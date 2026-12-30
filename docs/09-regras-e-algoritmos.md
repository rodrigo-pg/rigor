# 09 — Regras e algoritmos (`packages/domain`)

Tudo aqui é **função pura** em `packages/domain`, com testes de tabela. Parâmetros numéricos ficam em `packages/domain/src/config.ts` (versionados) para ajuste sem caçar números no código. Os valores abaixo são **padrões iniciais** a serem revisados com o profissional de educação física da metodologia.

Estrutura:
```
packages/domain/src/
├─ load/        e1rm.ts, percent.ts, rounding.ts (anilhas, máquinas, halteres), plates.ts
├─ progression/ prescribe.ts, update.ts, rules.ts (rule ids), deload.ts
├─ programming/ split.ts, volume.ts, select-exercises.ts, fit-duration.ts, injuries.ts
├─ readiness/   score.ts
├─ strength/    score.ts
├─ nutrition/   targets.ts, distribute.ts, weekly-review.ts
├─ gamification/ xp.ts, levels.ts, streak.ts
├─ form/        thresholds.ts, classify.ts
└─ config.ts
```

---

## 1. Carga

### 1.1 e1RM (carga máxima estimada)
Epley com repetições em reserva:
```
e1rm(load, reps, rir = 0) = load × (1 + (reps + rir) / 30)
```
- Só séries de trabalho com `reps` entre 1 e 15 entram (acima de 15 a estimativa é pouco confiável → peso 0,5).
- A estimativa da sessão = maior e1RM entre as séries; RIR inferido do esforço do exercício: `easy` → 3, `ideal` → 1,5, `hard` → 0.
- Atualização suavizada: `novo = antigo + 0,5 × (sessão − antigo)` se a sessão for menor que o antigo (evita queda brusca por um dia ruim); se maior, `novo = sessão`.

### 1.2 Carga alvo a partir do e1RM
```
loadFor(e1rm, reps, rir) = e1rm / (1 + (reps + rir) / 30)
```

### 1.3 Arredondamento para o equipamento (`rounding.ts`)
Entrada: `targetKg`, `loadKind`, `gymLoadModel`. Saída: `{ loadKg, detail }`.
- **Barra + anilhas:** gerar todas as cargas possíveis `bar + 2 × Σ anilhas por lado` respeitando a quantidade de pares (busca limitada; cachear por academia). Escolher a **maior carga ≤ alvo + 1%**; se o alvo estiver abaixo da barra vazia → barra vazia. `detail.platesPerSide` = combinação com menos anilhas (guloso do maior para o menor, validado pelo inventário).
- **Máquina (stack):** valor de `stack_values` mais próximo ≤ alvo + 2%; empate → menor.
- **Halteres:** valor da lista disponível mais próximo ≤ alvo + 2% (carga **por halter**).
- **Peso do corpo / elástico:** sem carga; progressão só em reps.
- **Menor salto** (`minIncrement`): diferença entre a carga atual e a próxima possível acima. Ex.: sem anilha de 1,25 kg, menor salto na barra = 5 kg.

### 1.4 Carga inicial (sem histórico)
Ordem de prioridade:
1. Carga informada no onboarding para o próprio exercício → e1RM.
2. Razão a partir de exercício relacionado com e1RM conhecido (`exercise_ratios`), confiança 0,6.
3. Padrões por sexo/peso corporal/experiência (`strength_standards` nível iniciante/intermediário) × 0,8, confiança 0,4.
4. Sem nada → **série de calibração**: o app propõe carga leve e pede "faça 8 reps e marque o esforço"; a resposta define o e1RM.
Primeira sessão de um exercício com confiança < 0,7 usa alvo de RIR +1 (mais conservador).

**Implementado (`domain/starting-load.ts`):** sem carga informada, o 1RM é estimado como fração do peso corporal por padrão de movimento e tipo de carga (ex.: supino com barra 0,85 × peso; agachamento 1,05; terra 1,2; puxada 0,7; halteres por mão), com exceções para isoladores (elevação lateral 0,08, cadeira extensora 0,5…). Fatores: experiência (começando 0,55; < 1 ano 0,75; 1–3 anos 1; > 3 anos 1,15), sexo (mulher 0,55 em membros superiores e 0,7 em inferiores; "outro" 0,65/0,8), idade (≥ 50: 0,85; ≥ 65: 0,7) e peso de referência limitado a 120 kg. A carga de trabalho mira ~3 reps na reserva (Epley com reps + 3). Arredondamento: barra pelas anilhas (mín. 20 kg), halteres de 2 em 2 kg (mín. 2), máquina pela pilha cadastrada ou de 5 em 5 kg. Os valores ficam do lado baixo das tabelas de força e precisam de validação do profissional de educação física; a primeira sessão calibra pelas reps e esforço registrados.

---

## 2. Progressão (por exercício, a cada sessão)

### 2.1 Modos
- `fixed` (principais: agachamento, supino, terra, desenvolvimento, remada pesada em objetivo força/hipertrofia): reps-alvo fixas por série (ex.: 4 × 6); progride carga.
- `range` (secundários e acessórios): faixa (ex.: 3 × 8–12); progressão dupla — sobe reps até o topo, depois carga e volta ao mínimo da faixa.

### 2.2 Regras (`progression/rules.ts`) — cada regra tem `ruleId` usado no "Por que esse peso?"

| ruleId | Condição (última sessão do exercício) | Próxima sessão |
| --- | --- | --- |
| `hit_target_easy` | todas as séries de trabalho ≥ reps-alvo (fixed) ou topo da faixa (range) **e** esforço `easy` | +2 × menor salto (fixed) / +menor salto e reps no mínimo da faixa (range) |
| `hit_target_ideal` | idem, esforço `ideal` | +1 × menor salto (fixed) / +menor salto e reps no mínimo (range) |
| `jump_too_large` | regra `hit_target_easy/ideal` dispararia, mas o menor salto > `maxJumpPercent` (padrão 5%) da carga atual | mantém a carga e soma +1 rep por série (até reps-alvo + 2); quando atingir, aplica o salto e volta às reps-alvo |
| `hit_target_hard` | idem, esforço `hard` | mantém carga e reps |
| `progressing_reps` | (range) abaixo do topo, todas ≥ mínimo | mantém carga, reps-alvo +1 em cada série até o topo |
| `missed_once` | alguma série < reps-alvo (fixed) ou < mínimo (range) | mantém carga; `consecutive_fail += 1` |
| `missed_twice` | `consecutive_fail ≥ 2` | −1 × menor salto ou −5% (o que for maior, respeitando o arredondamento); zera falhas |
| `stalled` | 3 ciclos sem subir carga | troca para variação do mesmo padrão (via catalog/substituições) no próximo mesociclo, ou reduz −10% e reconstrói |
| `low_readiness` | prontidão do dia < 50 e o usuário aceitou "pegar leve" | RIR alvo +1, −1 série nos principais, carga −5% |
| `deload_week` | semana marcada como deload | volume × 0,6 (séries arredondadas para baixo, mín. 1), carga × 0,9 |
| `first_session` | sem histórico | ver 1.4 |
| `pain_reported` | dor relatada no exercício | não prescreve o exercício; programming recebe `training.pain_reported`; training oferece substituto compatível com a lesão |

Precedência: `pain_reported` > `deload_week` > `low_readiness` > `missed_twice` > `stalled` > `jump_too_large` > `hit_target_*` > `progressing_reps` > `missed_once`.

### 2.3 Prescrição da sessão (`prescribe.ts`)
Entrada: dia planejado, progressões, estimativas, modelo de carga da academia, lesões ativas, prontidão, duração-alvo, semana do programa. Saída: lista de exercícios com séries `{ kind, targetLoadKg, targetReps, targetRir }`, `restSec`, `ruleId` e `rationaleInputs`.
- **Aquecimento** para principais com carga ≥ 40 kg: 2–3 séries (barra × 10, 50% × 5, 75% × 3, arredondadas). Não contam para progressão nem volume.
- **Rotação de exercícios ("deixados de lado"):** no slot `accessory`, se o exercício não é feito há ≥ 3 semanas e a variedade do perfil é 2 ou 3, pode trocar por outro do mesmo padrão que esteja há mais tempo sem uso.
- **Recuperação muscular:** se um músculo-alvo teve ≥ 6 séries pesadas nas últimas 48 h (ex.: treino extra), reduz 1 série dele.

### 2.4 Ajuste por duração (`fit-duration.ts`)
Tempo estimado da série = 40 s de execução + descanso prescrito; aquecimento 60 s por série; troca de exercício 90 s.
Enquanto o total > duração-alvo:
1. remover 1 série do acessório com mais séries (mínimo 2 séries por acessório);
2. depois remover acessórios inteiros, do último para o primeiro;
3. depois remover 1 série dos secundários (mínimo 2);
4. nunca remover principais; se ainda passar, avisa "Esse treino precisa de ~X min".
Resultado inclui o diff (`20 → 15 séries`) mostrado na tela "Ajustar treino".

### 2.5 Recordes
Ao concluir, para cada exercício e para a academia da sessão e global:
- `e1rm` novo máximo; `heaviest` maior carga com ≥ 1 rep; `reps_at_load` mais reps numa carga já registrada; `volume_session` maior volume do exercício numa sessão.
- Publica `training.pr_achieved` só para `e1rm` e `heaviest` (os outros aparecem no resumo).

---

## 3. Programa (`programming/*`)

### 3.1 Divisão por dias/semana
| Dias | Iniciante | Intermediário/Avançado |
| --- | --- | --- |
| 2 | Full body A/B | Full body A/B |
| 3 | Full body A/B/C | Full body ou Superior/Inferior/Full |
| 4 | Superior/Inferior ×2 | Superior/Inferior ×2 |
| 5 | Superior/Inferior + Full | Push/Pull/Legs + Superior/Inferior |
| 6 | Push/Pull/Legs ×2 (iniciante limitado a 5, sugerir 1 dia de descanso) | Push/Pull/Legs ×2 |
Princípio: cada grupo muscular **pelo menos 2× por semana** quando os dias permitem.

### 3.2 Volume semanal por grupo muscular (séries de trabalho)
| Experiência | Início do mesociclo | Fim (antes do deload) |
| --- | --- | --- |
| Começando / < 1 ano | 8 | 12 |
| 1–3 anos | 10 | 16 |
| > 3 anos | 12 | 20 |
Objetivo `strength`: −20% de volume nos acessórios, mais séries nos principais. `health`: volume inicial do iniciante e sem progressão de volume. Progressão de volume: +1 série por grupo por semana até o teto. Grupos pequenos (bíceps, tríceps, panturrilha, ombro lateral/posterior) contam séries indiretas como 0,5.

### 3.3 Faixas de repetição por objetivo
| Objetivo | Principais | Secundários | Acessórios |
| --- | --- | --- | --- |
| hypertrophy | 6–8 fixed | 8–12 range | 10–15 range |
| strength | 3–5 fixed | 6–8 fixed | 8–12 range |
| fat_loss | 6–8 fixed | 8–12 range | 12–15 range |
| health | 8–10 fixed | 10–12 range | 12–15 range |
RIR alvo: hypertrophy/fat_loss 1–2; strength 2 nos principais; health 2–3. Descanso: principais 150–180 s, secundários 120 s, acessórios 60–90 s.

### 3.4 Seleção de exercícios (`select-exercises.ts`)
Para cada slot do dia (definido pelo template da divisão: ex. Inferior = `squat main`, `hinge secondary`, `quad accessory`, `hamstring accessory`, `calf accessory`):
1. candidatos do catálogo com o padrão/músculo do slot;
2. filtrar por equipamento disponível na academia ativa;
3. filtrar por contraindicações das lesões ativas (`region` + `triggers`);
4. filtrar por `skill_level ≤ experiência + 1`;
5. ordenar: preferência por compostos nos slots `main`, por exercícios com histórico do usuário, depois variedade;
6. evitar o mesmo exercício em dois dias da mesma semana (exceto `main` em full body).
Se um slot ficar sem candidato, usa o slot alternativo do template ou peso corporal; registra no `rationale`.

### 3.4.1 Base que todo plano tem (implementado em `domain/index.ts`)
- **Movimentos por tipo de dia:** Superior = empurrar, puxar, empurrar, puxar, desenvolvimento, **tríceps**, rosca; Empurrar = empurrar, empurrar, desenvolvimento, **tríceps**; Puxar = puxar, puxar, dobradiça, rosca; Inferior/Pernas e Corpo inteiro como antes. Até dez/2026 tríceps e core nunca entravam no plano.
- **Core 2× por semana** (`coreDays`): um exercício de abdômen (3 × 12, descanso 60 s) em dois dias, de preferência Inferior, Pernas ou Corpo inteiro, o mais afastados possível; com um dia só, uma vez. Cada dia usa um exercício diferente: iniciantes `dead-bug`, `crunch`, `reverse-crunch`, `bird-dog`; os demais `cable-crunch`, `hanging-knee-raise`, `ab-wheel-barbell`, `reverse-crunch`, `pallof-press`… Iniciantes começam pela prancha; os demais têm a prancha lateral na lista.
  - Fonte: ACSM, *Progression models in resistance training for healthy adults*, Med Sci Sports Exerc, 2009, doi 10.1249/MSS.0b013e3181915670 (2–3 dias por semana por grupo muscular); frequência ≥ 2×/semana igual ou melhor que 1× (Schoenfeld et al., 2016, Sports Med, doi 10.1007/s40279-016-0543-8; 2019, doi 10.1080/02640414.2018.1555906). Exercícios de abdômen não reduzem gordura local (Vispute et al., 2011, J Strength Cond Res, doi 10.1519/JSC.0b013e3181fb4a46): o app não promete "barriga trincada". DOIs conferidos no PubMed.
- **Séries por tempo** (`domain/timed.ts`): prancha, prancha lateral, canoinha e os carregamentos (fazendeiro, unilateral) são medidos em segundos, guardados no campo `reps` da série. Começam em 20 s (iniciante) ou 30 s; a progressão soma 5 s depois de uma sessão completa com esforço Fácil ou Ideal (`progressing_time`), mantém com Difícil ou na primeira falha (`holding_time`) e tira 5 s na segunda falha seguida (`reduced_time`), sempre entre 15 e 90 s. Não geram recordes de carga nem de repetições. Na tela da série, um cronômetro regressivo apita e vibra no fim e preenche os segundos; parar antes registra o tempo feito.
- **Atenção extra** (`OnboardingInput.focus`, até 2 áreas; `domain/focus.ts`): cada área põe um exercício a mais (3 séries, descanso 60 s) em dois dias da semana, espalhados (`spreadDays`) entre os tipos de dia que combinam e evitando dias que já têm um extra; ~6 séries semanais a mais (Schoenfeld et al., 2017). Os dois dias alternam opções (ex.: Braços = bíceps num dia, tríceps no outro; Ombros = elevação lateral e face pull/crucifixo inverso); vale a primeira opção que o equipamento permite e que ainda não está no dia. "Abdômen e core" sobe o core de 2 para 3 dias. Lesão na região da área (Cotovelo, Ombro, Punho, Pescoço, Quadril, Tornozelo) esconde a área. Pescoço: máquina ou cinto (equipamento `neck`), anilha no banco ou isometria com elástico; para iniciantes começa pela isometria e pelo encolhimento. Antebraço: flexão e extensão de punho, pendurar na barra (por tempo), fazendeiro. Glúteos: elevação de quadril, abdução com elástico, coice.
- **Acessório prioritário** (`Prescription.priority`): quando o tempo aperta, `fitDuration` corta primeiro séries e exercícios dos acessórios comuns; o core (e, depois, os focos escolhidos) só sai por último.

### 3.4.2 Sete dias e treino em outro lugar
- **7 dias** (`hybridMix`, `needsLightDay`): a semana de 7 dias (ou 6+ para iniciantes) exige cardio ou mobilidade. Dias de musculação têm teto: iniciante 5 (4 numa semana de 7), demais 6; o que passar vira dia leve (cardio, se escolhido, senão mobilidade). Base: 48 h entre treinos pesados do mesmo grupo (ACSM 2009). API recusa com `ROUTINE_LIGHT_DAY_REQUIRED`.
- **Treinar em outro lugar / Modo viagem** (`adaptDay`, `placeEquipment`): o dia planejado se adapta ao equipamento do lugar (academia salva ou kit pronto: hotel = halteres, banco e elástico; só halteres e elástico; sem equipamento). O que o lugar permite fica; o resto vira outro exercício do mesmo movimento, mesmo músculo primeiro, carregado antes de peso do corpo, sem repetir no dia; nas escadas de calistenia, treinados pulam o primeiro degrau e só avançados começam no último. O substituto parte do próprio histórico (`prescribeDay`), então a progressão do plano não muda. A sessão guarda `place` e não leva o `gymId` da academia de sempre. "Só hoje" vale até o fim do dia; o modo viagem vale até a data escolhida (3, 7 ou 14 dias) e termina sozinho.

### 3.4.3 Qual dia do plano é hoje
`Program.startedAt` marca quando o plano começou (onboarding, nova rotina ou plano de criador; reconstruções por academia ou lesão mantêm a data). O dia de hoje é `planProgress(histórico, startedAt) % dias` (`domain/index.ts`): só contam treinos concluídos desde o início do plano, então um plano novo começa no dia A mesmo com histórico antigo. O app manda `dayIndex` (o dia que mostrou) ao iniciar a sessão e a API usa esse dia quando é válido, para os dois nunca divergirem.

### 3.5 Deload
Semana `deload_week` = semana 6 no template padrão de 8 semanas (semanas 7–8 retomam a progressão a partir das cargas pré-deload) — configurável por template. Deload reativo: se em 2 semanas seguidas ≥ 40% dos exercícios forem `hard` ou a prontidão média for < 50, antecipa o deload (avisa o usuário).

### 3.6 Lesões
- Cada `trigger` mapeia padrões/exercícios a evitar (tabela em config): `overhead` → `vertical_push` e exercícios com contraindicação `overhead`; `deep_flexion` (joelho) → limitar agachamento profundo, priorizar leg press com amplitude parcial, etc.
- Check-in a cada 14 dias: `better` → reintroduz 1 exercício evitado com carga −30% e RIR 3; `same` → mantém; `worse` → evita também padrões vizinhos e mostra recomendação de procurar profissional; `resolved` → remove restrição.

---

## 4. Prontidão (`readiness/score.ts`)
Base pessoal: média e desvio dos últimos 28 dias (mínimo 7 dias de dados; antes disso, nota "calibrando").
```
z_hrv   = (hrv − média_hrv) / dp_hrv
z_rhr   = −(rhr − média_rhr) / dp_rhr
z_sleep = (sono_min − média_sono) / dp_sono         (limitado a ±2)
z_load  = −(volume_7d − média_volume_7d_28d) / dp   (carga de treino recente)
bruto   = 0,35·z_hrv + 0,25·z_rhr + 0,25·z_sleep + 0,15·z_load
nota    = clamp(round(70 + 15·bruto), 0, 100)
```
Recomendação: ≥ 80 `push` ("Treine forte"), 60–79 `normal`, 45–59 `easy` (oferece "pegar leve"), < 45 `rest` (sugere mobilidade ou descanso; o usuário decide). Faltando um componente, redistribui os pesos. **Texto da interface deixa claro que é uma sugestão, não avaliação médica.**

## 5. Pontuação de força (`strength/score.ts`)
- Para cada grupo muscular, exercício de referência (peito: supino reto; costas: remada curvada/puxada; pernas: agachamento livre; ombros: desenvolvimento; braços: rosca/tríceps; posterior: terra).
- Nível pelo e1RM comparado a `strength_standards` (sexo, faixa de peso corporal): iniciante 20, novato 40, intermediário 60, avançado 80, elite 100, interpolado linearmente.
- Grupo sem referência registrada → usa melhor exercício do grupo com razão do catálogo; sem nada → "sem dados".
- Total = soma das notas dos 6 grupos (0–600). Histórico semanal em `strength_scores`.

## 6. Nutrição (`nutrition/*`)
### 6.1 Metas
```
TMB (Mifflin-St Jeor): homem 10·peso + 6,25·altura − 5·idade + 5; mulher … − 161; "outro": média dos dois
Gasto em dia de descanso = TMB × 1,4 (ajustável por passos médios: 1,3 / 1,4 / 1,55)
Dia de treino = descanso + kcal do treino (≈ 5 kcal × min de treino, limitado a 400)
Ajuste do modo: surplus +250, maintain 0, deficit −300 (no máx. −20% do gasto)
Com ritmo escolhido (onboarding / Meta): ±1100 kcal/dia por kg/semana (≈7700 kcal/kg)
  perda: 0,25 · 0,5 · 0,75 · 1 kg/semana, só até 0,75% do peso; déficit até −25% do gasto
  ganho: 0,25 · 0,5 kg/semana; manter: sem ritmo
  revisão semanal mira o ritmo escolhido ± max(0,15; 40% do ritmo)
Proteína = 2,0 g/kg (mín. 1,6 g/kg), igual em todos os dias
Gordura = 0,9 g/kg (mín. 0,6 g/kg)
Carboidrato = restante
```
**Pisos de segurança (validar com nutricionista):** kcal nunca < max(TMB, 1500 homem / 1200 mulher); déficit não disponível para quem informou idade < 18; perda alvo máx. 0,75%/semana do peso.

### 6.2 Distribuição por refeição
Proteína dividida igualmente entre refeições principais (mín. 25 g cada); pré-treino (60–120 min antes): carbo moderado, pouca gordura; pós-treino: ≥ 30 g de proteína e mais carboidrato. Horário do treino vem dos lembretes/perfil.

### 6.3 Revisão semanal
- Tendência de peso = regressão linear da média móvel de 7 dias nos últimos 14 dias (precisa de ≥ 4 pesagens).
- Alvo: surplus +0,25 a +0,5 kg/sem; maintain −0,2 a +0,2; deficit −0,25% a −0,75% do peso/sem.
- Fora da faixa por 2 semanas seguidas → ajusta ±100 kcal (máx. ±150 por semana), sempre respeitando pisos. Dentro → `keep`.
- Aderência < 4 dias registrados na semana → `keep` com mensagem sobre registrar mais (não ajusta com dados ruins).

## 7. Gamificação
- XP: sessão concluída +100; PR (`e1rm`/`heaviest`) +50 cada (máx. 3 por sessão); semana completa +200; medalha +100; desafio vencido +300.
- Nível: XP total para o nível `n` = `250 × n × (n − 1)` (nível 2 = 500, nível 14 = 45.500, nível 15 = 52.500). A tela mostra o XP dentro do nível atual (os números do design são ilustrativos). Nomes por faixa: 1–4 Ferro, 5–9 Bronze, 10–14 Aço, 15–19 Titânio, 20+ Rigor.
- **Sequência semanal:** semana conta se `sessões concluídas ≥ max(2, dias_planejados − 1)`. Fecha no domingo 23:59 local. Semana não cumprida com proteção disponível → usuário escolhe usar (sheet) até segunda 12:00; senão zera.
- Proteções: +1 a cada 4 semanas seguidas cumpridas, máximo 2 guardadas.
- Medalhas (exemplos semeados): 1/10/50/100/250 treinos; 4/12/26/52 semanas; 1/10/100 toneladas acumuladas; supino/agachamento/terra com e1RM ≥ 1×/1,5×/2× o peso corporal; primeira análise de execução; 7 dias de registro alimentar.

## 8. Execução (`form/*`)
Limiares por exercício (ex.: agachamento — profundidade: ângulo do quadril abaixo da linha do joelho; valgo: deslocamento medial do joelho > 10% da largura do quadril; tronco: variação > 15° entre reps). Classifica cada rep em `ok`/`warn`. Nota = 100 − 8 por `warn` em reps diferentes (mín. 40). Tabela completa por exercício a ser definida com o profissional no M7.

## 9. Treino híbrido (`domain/hybrid.ts`, `domain/mobility.ts`)

Entrada: dias da semana, duração, modalidades marcadas (musculação, calistenia, cardio, mobilidade), prioridade e tipo de cardio. Sem modalidades (ou só musculação) → plano de musculação da §1.

**Dias por tipo** (`hybridMix`):
```
mobilidade como prioridade e 3+ dias → 1 dia só de mobilidade
sem musculação/calistenia → todos os dias restantes são de cardio
prioridade cardio → força = mín(dias−1, máx(1, mín(2, ⌊dias/2⌋)))   (OMS: 2 dias de força)
prioridade força/calistenia → 1 dia de cardio a partir de 4 dias; abaixo disso, cardio só depois da musculação
prioridade mobilidade com 3+ dias restantes → força = restantes − 1, 1 dia de cardio
```
Dias de cardio e de mobilidade são espalhados de forma uniforme na semana; o resto é força.

**Regras de organização** (fontes):
- Musculação e cardio são compatíveis para massa e força máxima; a força explosiva sofre mais na mesma sessão (Schumann et al., 2022, *Sports Med*, doi 10.1007/s40279-021-01587-7).
- Corrida interfere mais que bike; a interferência cresce com frequência e duração (Wilson et al., 2012, *J Strength Cond Res*, doi 10.1519/JSC.0b013e31823a3e2d) → cardio leve depois da musculação só nos dias de superior (ou em todos quando o cardio é prioridade ou não há dia próprio de cardio).
- Na mesma sessão, musculação antes do cardio (Murlasits et al., 2018, *J Sports Sci*, doi 10.1080/02640414.2017.1364405).
- ~80% do cardio leve (zona 2, "dá para conversar") e no máximo 1 sessão intervalada por semana, só com 2+ dias de cardio, nunca na véspera de dia de perna; caminhada é sempre leve (Seiler, 2010, *IJSPP*, doi 10.1123/ijspp.5.3.276).
- Atividade semanal de referência: 150–300 min moderados e força em 2+ dias (Bull et al., 2020, *BJSM*, doi 10.1136/bjsports-2020-102955).
- Mobilidade no fim de cada treino (8 min; 10 min quando é prioridade) e dia próprio de até 30 min; posições de 20–30 s (Garber et al., 2011, *MSSE*, doi 10.1249/MSS.0b013e318213fefb). A rotina favorece a região treinada no dia (`mobilityRoutine`).

**Etapas e cronômetros guiados** (`domain/guided.ts`): o treino tem etapas (Musculação, Cardio, Mobilidade) que podem ser feitas em qualquer ordem; o plano só sugere a ordem. Cardio contínuo: cronômetro crescente com a meta em minutos (aviso ao atingir). Intervalado: aquecimento e volta à calma dividem o tempo que sobra das rodadas na proporção 8:5 (8 + 5 min no caso usual), depois `rodadas × (trabalho + recuperação)`. Mobilidade: uma posição por vez, `holdSec` por lado com 5 s para trocar de lado ou de posição; termina sozinha e registra `log_block` com esforço 3. Troca de fase: vibração e bipe curto (som respeita o modo silencioso); com a tela bloqueada ou o app em segundo plano, notificações locais agendadas para cada troca (até 40, canceladas ao pausar, registrar, pular ou cancelar o treino). Registra-se o tempo real; pular fase só avança a posição.

**Atividade avulsa** (`domain/activities.ts`, tabela `activities`): corrida, bike, natação, remo, caminhada, futebol, luta, dança, yoga ou outra; dia (hoje, ontem ou anteontem), 1–600 min, esforço 1–10, distância opcional só para corrida, bike, natação, remo e caminhada. Conta nos minutos de cardio da semana (yoga conta como sessão de mobilidade; esforço ≥ 7 entra no lado intenso do 80/20) e nos dias da sequência semanal. Nunca muda a progressão de força. Máximo de 10 por dia.

**Ajuste de tempo** (`fitDay`, tela "Ajustar treino"): a mobilidade mantém o tempo (até 1/3 da sessão); em dia só de cardio o resto vai para o cardio; em dia de força a musculação planejada fica (só é cortada se sozinha passar do tempo) e o cardio depois dela recebe apenas o tempo que sobra (sai abaixo de 10 min). Vale sempre com a duração da rotina; "Ajustar treino" só troca a duração do dia. O total nunca passa do tempo escolhido, salvo quando os exercícios principais sozinhos já passam.

**Tempo:** cardio depois da musculação = 15 min (quando há prioridade de cardio, treino de 60+ min ou nenhum dia de cardio); a musculação usa o tempo restante (mín. 25 min). Dia de cardio = duração − mobilidade. Intervalado: 8 min de aquecimento, rounds de 1 min forte + 2 min leve (4 a 10), 5 min de volta à calma.

**Calistenia:** mesmos padrões de movimento da §1, só com exercícios de peso do corpo e com barra (rack), banco ou elástico se existirem. Com musculação e calistenia, os dias de força se alternam (a prioridade fica com a metade maior).

**Progressão por variação** (`domain/calisthenics.ts`, Kotarsky et al., 2018, doi 10.1519/JSC.0000000000002345). Escadas, da mais fácil para a mais difícil:
```
empurrar: flexão no joelho → flexão inclinada (banco) → flexão → flexão declinada (banco) → paralelas (rack)
puxar:    remada com elástico → remada invertida (rack + barra) → barra supinada → barra pronada (rack)
agachar:  agachamento livre → afundo reverso → afundo → búlgaro (banco)
quadril:  ponte → ponte unilateral → flexão nórdica
core:     dead bug → prancha → hollow
panturrilha: em pé → unilateral
```
- Todas as séries feitas, esforço não "difícil" e 15+ repetições → próxima variação que o equipamento permite, com no máx. 8 repetições (`next_variation`).
- Abaixo da meta duas vezes seguidas → variação anterior, com as repetições do plano (`easier_variation`).
- O slot segue a última variação registrada no histórico, se ainda for possível com o equipamento atual.

**Acompanhamento** (`weeklyActivity`): minutos de cardio por semana (segunda a domingo), parte intervalada, distância e número de sessões de mobilidade nas últimas 6 semanas; a tela de Progresso compara o cardio com a referência da OMS (150 min) e a mobilidade com 2–3 vezes por semana.

**Progressão do cardio** (`prescribeBlocks`, a partir do último registro do mesmo bloco):
```
esforço ≤ 6 → +10% do tempo (arredondado a 5 min; teto = +50% do plano)
esforço ≥ 9 → −10% (piso = −30% do plano)
7–8 → mantém o tempo registrado
semana de recuperação → −30%
intervalado → rounds recalculados pelo novo tempo
```
Registro: minutos (1–300), esforço 1–10 e distância opcional (até 300 km). Um dia sem exercícios pode ser concluído com pelo menos um bloco registrado.

## 10. Água (`domain/water.ts`)
```
meta = 35 ml × peso (kg) + 500 ml por hora de treino planejado no dia
arredondada a 250 ml, entre 1,5 L e 6 L
registro: 50 a 2.000 ml por vez (atalhos 250 e 500 ml)
lembrete (push, 15h no fuso da pessoa): só se registrou água nos últimos 7 dias,
  manteve o lembrete ligado e está abaixo de 40% da meta; no máx. 1 por dia
```
Consumo de água é dado de saúde: registrar exige o consentimento `health_data`; revogar apaga os registros. Na prévia local fica só no aparelho.

## 11. Suplementos (`domain/supplements.ts`)
O app **não prescreve** suplementos (prescrição é de nutricionista ou médico, Resolução CFN 656/2020). A pessoa cadastra o que já toma: nome, dose (0,01–10.000), unidade (g, mg, mcg, UI, cápsula, ml, dose), lembrete diário opcional (hora local 0–23). Máximo de 20 itens. O checklist só marca o dia (sem sequência).

Catálogo **educativo**, mostrado só para maiores de 18: creatina e cafeína (evidência forte; Kreider et al., 2017, doi 10.1186/s12970-017-0173-z; Guest et al., 2021, doi 10.1186/s12970-020-00383-4), proteína em pó (conveniência, é alimento), vitamina D, ferro e B12 (dependem de exame), ômega-3 e multivitamínico (evidência limitada), sempre com aviso para procurar um profissional.

Lembrete: push na hora escolhida se algum item daquela hora ainda não foi marcado no dia (1 por hora/dia). Suplementos são dado de saúde: exigem `health_data`; revogar apaga os registros.

