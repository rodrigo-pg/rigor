# 10 — Telas e fluxos

Fonte visual: **[design/README.md](design/README.md)** — imagem e HTML de cada tela exportados do canvas "Rigor — telas do app". O número entre parênteses é o prefixo do arquivo da tela na pasta do fluxo (ex.: Fluxo 2, (3) → `design/telas/2-motor-de-treino/03-serie-em-andamento.png`). **Implemente cada tela comparando com a imagem.** Cada tela abaixo indica rota (expo-router), dados (endpoints) e estados obrigatórios. Todos os números e nomes das pranchas são exemplos.

Estados que **toda** tela com dados implementa: carregando (skeleton com as formas da tela, não spinner solto), vazio (texto do tom de voz), erro (mensagem + "Tentar de novo"), offline (dados em cache + aviso discreto).

## Navegação

- Sem sessão → `(onboarding)/bem-vindo`.
- Sessão anônima com onboarding incompleto → retoma na última etapa (rascunho em MMKV).
- Sessão anônima com programa → `(onboarding)/plano` (precisa criar conta).
- Registrado sem programa → onboarding autenticado (a partir de Objetivo).
- Registrado com programa → `(tabs)/hoje`. Treino em andamento → barra fixa acima das abas, igual em todas elas (inclusive Hoje): "Voltar ao treino" em destaque e, ao lado, cancelar (com confirmação).
- Abas: **Hoje**, **Treinos**, **Dieta**, **Progresso**, **Social**, **Perfil**. Por enquanto a aba Social fica oculta (`features.social = false` em `apps/mobile/src/lib/features.ts`); rotas e API continuam prontas. Planos de criadores (Treinos › Planos e o atalho no Perfil) também ficam ocultos (`features.creatorPlans = false`) até haver criadores. O Modo foco também fica oculto (`features.focusMode = false`) até a Apple liberar o Family Controls.

---

## Fluxo 1 · Onboarding (página "1 · Onboarding")

Imagens: [`design/telas/1-onboarding/`](design/telas/1-onboarding/) · HTML com medidas: [`design/fonte/1-onboarding/`](design/fonte/1-onboarding/)

O rascunho das respostas vive em `onboardingStore` (zustand + MMKV) e só é enviado em `gerando`. Validação com zod por etapa. Barra de progresso de 9 segmentos.

> **Revisão de produto (dez/2026):** saíram as telas Lesões, Saúde e lembretes e Cargas atuais (as cargas são calibradas no primeiro treino) (sem tratar dor no onboarding e sem integração com relógio por enquanto) e o aviso de leitura da faixa de peso. Depois, a etapa de Equipamentos também saiu: a lista vem do tipo de academia e é ajustada em Perfil › Academias e equipamentos. Entraram duas telas de alimentação. Depois do plano pronto, o CTA leva à assinatura; a conta só é criada depois que a compra é confirmada. As pranchas do design ainda mostram o fluxo anterior.

| Tela (prancha) | Rota | Conteúdo e regras | Dados |
| --- | --- | --- | --- |
| Boas-vindas (0) | `bem-vindo` | "Motivação acaba. Rigor fica." ocupa só a altura da tela (título em uma linha por verso, ajustado à largura e altura); Começar e Já tenho conta sempre visíveis no rodapé; Começar → `signInAnonymously` | — |
| Objetivo (1) | `objetivo` | 4 opções (radio) | — |
| Experiência (2) | `experiencia` | 4 opções | — |
| Sobre você (3) | `sobre-voce` | sexo, idade, altura, peso; teclado numérico; vírgula decimal | — |
| Rotina (4) | `rotina` | dias/semana (2–6), quais dias (deve bater com o nº escolhido), duração; mostra estimativa de séries | — |
| Modalidades (5) | `modalidades` (também em Perfil › Rotina de treino, `perfil/rotina`, que também troca os dias da semana e a duração e remonta a semana com `PUT /v1/program/routine`) | musculação, calistenia, cardio, alongamento e mobilidade (marca várias; padrão por objetivo, `defaultModalities`: musculação + mobilidade para todos, cardio também em Definir e Saúde; muda junto com o objetivo até a pessoa mexer); "O que vem primeiro?" define a prioridade; tipo de cardio (corrida, bike, natação, remo, caminhada); "Atenção extra (opcional)" com até 2 áreas em botões (Abdômen e core, Braços, Ombros e postura, Antebraço e pegada, Pescoço e trapézio, Glúteos, Panturrilhas), sem escolher músculo por músculo. Monta a semana híbrida (`domain.makeProgram` → `planHybrid`) | — |
| Onde treina (6) | `academia` | academia completa, pequena ou em casa (nome automático: "Minha academia"/"Em casa", editável no Perfil) | — |
| Foco na alimentação (7) | `dieta` | Perder, manter ou ganhar peso (padrão pelo objetivo) e metas calculadas (`domain.nutritionTargets`); "Manter" pula o ritmo; "Pular alimentação" vai direto ao plano | — |
| Ritmo (8) | `ritmo` | kg por semana (perda 0,25–1, limitada a 0,75% do peso; ganho 0,25–0,5), kcal/dia em relação à manutenção e aviso quando o piso de segurança limita o ritmo (`domain.availablePaces`) | — |
| Preferências (9) | `preferencias` | refeições por dia, restrições, estilos; consentimento de dados de alimentação obrigatório para salvar | — |
| Montando o plano (10) | `gerando` | `POST /v1/onboarding`; barra de progresso e checklist em que cada etapa recebe o check em sequência (a última espera o plano); erro → tentar de novo | `POST /v1/onboarding` |
| Plano pronto (11) | `plano` | divisão e semanas; dias da semana navegáveis (cada treino com exercícios e cargas); link discreto "Por que esse plano?" (sem número de estudos); card de metas de alimentação; CTA "Começar" → assinatura (na prévia local, vai para Hoje) | — |
| Por que esse plano (11a) | `ciencia/index` | 6 princípios com referência | — |
| Detalhe do princípio (11b) | `ciencia/[principio]` | estudo, como aplicamos, citação, DOI | — |
| Assinatura (11c) | `assinar` | benefícios, planos da loja (RevenueCat com ID anônimo, sem conta), renovação e links legais; "Assinar" compra na hora; confirmada a compra → `conta`. Sem opção gratuita nesta tela; abaixo do botão, "Ao assinar, você concorda com os Termos de uso e a Política de privacidade" (com links) | RevenueCat |
| Criar conta (12) | `conta` | Apple, Google, e-mail; após login: claim (ver 06), salva as preferências de alimentação (`POST /v1/nutrition/profile`). Depois de uma compra no onboarding: título "Assinatura confirmada" e convite para **entrar** (botão nativo da Apple primeiro), sem voltar; o `Purchases.logIn` junta a compra anônima à conta e `POST /v1/billing/sync` confirma. Se o app fechar antes, a abertura seguinte volta para esta tela | `POST /v1/auth/claim`, `POST /v1/nutrition/profile`, `POST /v1/billing/sync` |

Consentimentos coletados no onboarding: termos e privacidade (Criar conta), dados de alimentação (Preferências), processamento por IA (no primeiro uso de recurso de IA).

## Fluxo 2 · Motor de treino (página "2 · Motor de treino")

Imagens: [`design/telas/2-motor-de-treino/`](design/telas/2-motor-de-treino/) · HTML com medidas: [`design/fonte/2-motor-de-treino/`](design/fonte/2-motor-de-treino/)

| Tela | Rota | Conteúdo e regras | Dados |
| --- | --- | --- | --- |
| Hoje (1) | `(tabs)/hoje` | data/semana, treino do dia, "Sua semana" (iniciais dos dias com feito, não feito, previsto, hoje e descanso; dias antes do início do plano não contam como falta), resumo com "min · Ajustar" compacto, exercícios (toque → Por que), resumo da alimentação do dia (kcal restantes, macros, água e suplementos marcados; toque → aba Dieta), aviso de cota, Começar treino. Prontidão e dica fixa saíram por enquanto (sem integração de saúde); alimentação tem aba própria | `GET /v1/training/today`, `GET /v1/gamification/summary`, `GET /v1/nutrition/days/:date` |
| Ajustar treino (2) | `(modals)/ajustar-treino` | duração (recalcula com `domain.fitDuration` local e mostra diff); "Onde você vai treinar?": academia de sempre, outra academia salva, hotel/condomínio, só halteres e elástico, sem equipamento; "Por quanto tempo?" (só hoje, 3 dias, 1 semana, 2 semanas = Modo viagem); a prévia mostra os exercícios já adaptados. Em Hoje, link "Treinar em outro lugar" ou faixa "Modo viagem: … até … · Encerrar" | `PUT /v1/training-profile` (se "sempre"), `POST /v1/gyms/:id/activate` |
| Série em andamento (3) | `treino/[sessionId]/index` | barra de etapas (Musculação · Cardio · Mobilidade, com ✓) tocável para fazer em qualquer ordem; cardio com cronômetro guiado (contínuo com meta; intervalado com rodadas, "Pular fase", vibração e bipe), "Terminar" abre tempo (pré-preenchido), distância opcional e esforço 1–10, ou "Registrar sem cronômetro"; mobilidade posição por posição com contagem regressiva, troca de lado, "Pular posição" e registro automático ao fim; "Pular hoje" (`skip_block`); o treino só fecha depois das etapas pendentes; dia só de cardio/mobilidade começa direto no bloco; cabeçalho com progresso, cronômetro tocável (pausa/retoma; para durante a pausa, só no aparelho) e X para cancelar (confirmação; registra abandono); abaixo do nome, ações em pílula: Ver execução, Trocar, Modo foco; Vídeo, Analisar execução, sugestão (toque → Por que), tabela de séries editável, anilhas por lado, Registrar série | `POST /v1/training/sessions` (início), `POST …/commands` (fila offline) |
| Por que esse peso (4) | `(modals)/porque-carga` | dados do `rationale` + botões "Usar X kg" / "Manter" + link da metodologia | `GET …/rationale` (com fallback local a partir de `prescription.rationaleInputs`) |
| Calculadora de anilhas (5) | `(modals)/anilhas` | desenho da barra, por lado, inventário da academia, tipo de barra | local (`domain.plates`) |
| Registrar atividade | `atividade` (link na Hoje e "+ Atividade" no card de cardio do Progresso) | tipo, quando (hoje/ontem/anteontem), duração, distância (tipos com distância), esforço 1–10, recentes dos últimos 30 dias com remover | `GET/POST /v1/activities`, `DELETE /v1/activities/:id` |
| Descanso (6) | `treino/[sessionId]/descanso` | anel, ±15 s, pular, próxima série, aviso do modo foco; notificação local quando acabar (app em background) | local |
| Avaliação de esforço (7) | `treino/[sessionId]/esforco` | aparece após a última série do exercício; Fácil/Ideal/Difícil; texto do efeito (regra prevista); "Sentiu dor? Avisar" → `report_pain` | comando `set_effort` |
| Trocar exercício (8) | `treino/[sessionId]/trocar` | motivo, alternativas com carga sugerida, "só hoje" | `GET …/substitutes`, comando `swap_exercise` |
| Treino concluído (9) | `treino/[sessionId]/resumo` | XP, três cards do mesmo tamanho (tempo, volume, séries; em dia só de cardio: tempo, minutos de cardio e distância), blocos registrados, resumo da IA (polling até `ready`), lista com PRs, Compartilhar, Concluir | `POST …/complete`, `GET …/summary` |

Regras de UX do treino: tudo funciona offline; registrar série vibra e inicia o descanso; editar carga de uma série atualiza as seguintes daquele exercício se o usuário confirmar ("Aplicar às próximas?").

## Fluxo 3 · Assinatura (página "3 · Assinatura")

Imagens: [`design/telas/3-assinatura/`](design/telas/3-assinatura/) · HTML com medidas: [`design/fonte/3-assinatura/`](design/fonte/3-assinatura/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Aviso de último grátis (1) | banner em `hoje` | anel de cota, "Ver" → paywall | `today.quotaWarning`, `GET /v1/billing/status` |
| Paywall (2) | `(modals)/paywall` | resultado dos treinos grátis (volume, PRs), benefícios, planos (preço do SDK), Restaurar compras, termos e privacidade | `Purchases.getOfferings()`, `GET /v1/progress/overview` |
| Assinatura ativa (3) | `(modals)/assinatura-ativa` | teste até, primeira cobrança, gerenciar | `GET /v1/billing/status` |

## Fluxo 4 · Exercícios e conteúdo (página "4 · Exercícios e conteúdo")

Imagens: [`design/telas/4-exercicios-e-conteudo/`](design/telas/4-exercicios-e-conteudo/) · HTML com medidas: [`design/fonte/4-exercicios-e-conteudo/`](design/fonte/4-exercicios-e-conteudo/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Biblioteca (1) | `(tabs)/treinos/index` | abas Exercícios / Mobilidade / Cardio (alongamentos com região e tempo → `treinos/mobilidade/[id]`; tipos de cardio com orientação de zona 2 e intervalado → `treinos/cardio/[id]`); busca; filtros "Que já fiz", "Do meu plano", "Só da minha academia" e músculo; cada linha com miniatura do mapa muscular, última carga do usuário, tendência (↑/↓/estável, `domain.exerciseProgress`) e selo PR recente | catálogo local + histórico |
| Exercício (2) | `(tabs)/treinos/exercicio/[id]` | mapa muscular frente/costas (principal e auxiliares, `domain.muscleMap`), recorde, 1RM estimado e variação, gráfico de evolução, últimas sessões, passos de execução e variações. Sem vídeo por enquanto | catálogo local + histórico |
| Gravando execução (3) | `analise-execucao/gravar` | câmera, guia de posicionamento, reps detectadas ao vivo, parar | local (pose) → upload de quadros |
| Resultado da análise (4) | `analise-execucao/[id]` | quadro com destaque, nota, achados, dica | `POST /v1/training/form-analyses`, `GET …/:id` |
| Planos (5) | `(tabs)/treinos/planos/index` | plano atual + sugestão, planos de criadores | `GET /v1/program`, `GET /v1/catalog/creator-plans` |
| Plano de criador (6) | `(tabs)/treinos/planos/[id]` | vídeo, criador, duração, fases, Começar (Premium) | `GET /v1/catalog/creator-plans/:id`, `POST /v1/program/from-creator-plan/:id` |

## Fluxo 5 · Progresso e saúde (página "5 · Progresso e saúde")

Imagens: [`design/telas/5-progresso-e-saude/`](design/telas/5-progresso-e-saude/) · HTML com medidas: [`design/fonte/5-progresso-e-saude/`](design/fonte/5-progresso-e-saude/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Visão geral (1) | `(tabs)/progresso/index` | sequência, anéis musculares da semana, gráfico de força (1RM estimado por sessão dos exercícios mais feitos, `domain.strengthTrend`), gráfico de peso corporal, card de cardio e mobilidade (barras empilhadas por semana: leve/zona 2 e intervalado, % leve nas 6 semanas vs. referência 80/20, minutos vs. OMS, sessões de mobilidade), fotos, atalho da retrospectiva | `GET /v1/progress/overview` |
| Força (2) | `progresso/forca` | total, nível, histórico, por grupo | `GET /v1/progress/strength` |
| Prontidão (3) | — | fora do app por enquanto (sem integração de saúde) | — |
| Medidas (4) | `progresso/medidas` | tipo, valor, variação, gráfico, histórico, adicionar | `GET/POST /v1/progress/body-metrics` |
| Fotos (5) | `progresso/fotos` | pose, comparação lado a lado, período, adicionar, compartilhar (gera imagem local) | `GET/POST /v1/progress/photos` |
| Retrospectiva (6) | `retrospectiva/[mes]` | stories (5 slides, toque avança), compartilhar | `GET /v1/progress/recaps/:yyyymm` |

## Fluxo 6 · Gamificação e social (página "6 · Gamificação e social")

Imagens: [`design/telas/6-gamificacao-e-social/`](design/telas/6-gamificacao-e-social/) · HTML com medidas: [`design/fonte/6-gamificacao-e-social/`](design/fonte/6-gamificacao-e-social/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Feed (1) | `(tabs)/social/index` | abas Feed/Grupos/Nível (troca sem animação de navegação); ícones no título abrem "Perfil e seguidores" e "Pessoas bloqueadas"; posts (PR, foto), reações, comentários | `GET /v1/social/feed` |
| Grupos (2) | `social/grupos` | meus grupos, sugestão da academia, criar grupo/desafio | `GET /v1/social/groups`, `…/suggested` |
| Desafio (3) | `social/grupo/[id]` | título, período, meu progresso, ranking | `GET /v1/social/groups/:id`, `GET /v1/social/challenges/:id` |
| Nível e medalhas (4) | `social/nivel` | nível, XP, como ganhar, medalhas | `GET /v1/gamification/summary`, `…/badges` |
| Proteção de sequência (5) | `(modals)/sequencia` | semanas, proteções, usar | `POST /v1/gamification/streak-freezes/use` |
| Editor de story (6) | `editor-story` | modelos Story (destaque do treino), Progressão (1RM estimado do exercício principal nos últimos treinos, "+X kg em N treinos", barras e volume vs. o último treino do mesmo dia; em treino só de cardio, minutos da semana com barras de 6 semanas; `domain/records.progressStory`) e Feed (quadrado), todos com foto opcional da galeria (preenche o quadro, sem bordas), figurinhas; render local para imagem (react-native-view-shot) e compartilhamento nativo para Instagram Stories | local |
| Modo foco (7) | `(modals)/modo-foco` | apps a bloquear (seleção nativa do sistema), liberar no descanso, ativar sozinho | `PUT /v1/me/settings` + módulo nativo |

Compartilhar e os 4 cards (prancha 08 a 12 deste fluxo): rota `compartilhar/[tipo]`, render local. A tela Recorde (celebração após PR) está no fluxo 2, prancha 10, rota `treino/[sessionId]/recorde`.

## Fluxo 7 · Perfil e suporte (página "7 · Perfil e suporte")

Imagens: [`design/telas/7-perfil-e-suporte/`](design/telas/7-perfil-e-suporte/) · HTML com medidas: [`design/fonte/7-perfil-e-suporte/`](design/fonte/7-perfil-e-suporte/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Perfil (1) | `(tabs)/perfil/index` | dados, plano e metas, academias, lesões, unidades, saúde, assinatura, metodologia, ajuda, sugestões, sair, excluir conta | `GET /v1/me` |
| Academias (2) | `perfil/academias/index` | lista com ativa, adicionar | `GET/POST /v1/gyms` |
| Equipamentos da academia (3) | `perfil/academias/[id]` | abas equipamentos/anilhas/recordes, ler faixa por foto, personalizado | `GET /v1/gyms/:id`, `PUT …/equipment`, `POST …/stack-scan`, `GET /v1/training/records?gymId=` |
| Check-in de lesão (4) | `(modals)/check-in-lesao` | 4 respostas e efeito | `POST /v1/injuries/:id/checkins` |
| Suporte (5) | `perfil/suporte` | chat, anexar foto, status ao vivo, handoff | `GET/POST /v1/support/conversations/:id/messages` |
| Sugestões (6) | `perfil/sugestoes` | filtros, votar, sugerir | `GET/POST /v1/support/feature-requests`, `…/vote` |

## Fluxo 8 · Alimentação (página "8 · Alimentação")

Imagens: [`design/telas/8-alimentacao/`](design/telas/8-alimentacao/) · HTML com medidas: [`design/fonte/8-alimentacao/`](design/fonte/8-alimentacao/)

| Tela | Rota | Conteúdo | Dados |
| --- | --- | --- | --- |
| Meta (1) | `nutricao/meta` | modo, kcal e macros (treino/descanso), explicação | `GET/PUT /v1/nutrition/profile`, `GET /v1/nutrition/targets` |
| Preferências (2) | `nutricao/preferencias` | refeições/dia, restrições, como come, horário do treino | `PUT /v1/nutrition/profile` |
| Cardápio (3) | `nutricao/cardapio` | refeições do dia com horário, kcal, troca, gerar outra, lista de compras | `POST /v1/nutrition/meal-plans`, `GET …/:date`, `POST …/planned-meals/:id/swap` |
| Alimentação hoje (4) | `(tabs)/alimentacao` (aba Dieta) | anel de kcal restantes, macros, card de Suplementos (checklist do dia com marcação instantânea e vibração; "+" → `nutricao/suplementos/novo` com nome, dose, unidade, lembrete e catálogo educativo só para 18+; ícone de ajustes → `nutricao/suplementos` "Meus suplementos" → `nutricao/suplementos/[id]` para editar ou remover), água com "desfazer" e sino de lembrete como ícones no cabeçalho (ligar abre um diálogo nativo explicando a regra das 15h), refeições de hoje agrupadas por refeição (cada cartão mostra o que foi registrado nela, com lixeira que pede confirmação, ou a sugestão do cardápio enquanto vazio). Em Hoje, o cartão "Alimentação de hoje" mostra água e suplementos como barras de meta, iguais às de macros, e "Registrar atividade" fica como link discreto no cartão "Sua semana", card de Água para todos, mesmo sem dieta (barra, +250/+500 ml, outro volume, desfazer, lembrete das 15h; meta 35 ml/kg + treino; pede consentimento de dados de saúde no primeiro registro), card "Registrar refeição" com as três formas (Digitar, Foto, Código), atalhos para revisão da semana e cardápio, refeições do dia com "+" por refeição; registrar abre a tela `nutricao/registrar` (tipo, busca TACO, nome, kcal e macros), pré-preenchida quando vem de uma refeição do cardápio | `GET /v1/nutrition/days/:date` |
| Foto da refeição (5) | `nutricao/camera` | tela com dois cartões grandes (Câmera, Galeria); a câmera abre em tela cheia com guia de enquadramento, botão de disparo central e atalho da galeria; depois, revisão da foto, descrição opcional da refeição, consentimento e reconhecimento; na lista reconhecida, cada alimento mostra kcal e % do prato (mais pesado primeiro) e pode ter as gramas ajustadas, ser trocado por outro da TACO ou tirado, e dá para adicionar alimento; cada item tem ícones ao lado da lixeira: lápis (trocar por outro da TACO) e varinha (dica para a Rigor, ex.: "é batata-doce"); com alguma dica, o rodapé mostra "Reanalisar com as correções" em cima de "Salvar refeição", e a reanálise manda a mesma foto de novo | upload + `POST /v1/nutrition/meal-photos/analyze` |
| Refeição reconhecida (6) | `nutricao/refeicao/[id]` | foto com etiquetas, total, itens com ± gramas e "Confira", adicionar item, salvar, aviso de diferença para o planejado | `GET /v1/nutrition/meal-photos/:id`, `POST /v1/nutrition/meal-logs` |
| Ajuste semanal (7) | `nutricao/semana` | tendência de peso, aderência, proteína média, decisão | `GET /v1/nutrition/weekly-reviews/latest`, `POST …/accept` |
| Lista de compras (8) | `nutricao/compras` | semana, itens por categoria, marcar, enviar (share sheet) | `GET/PATCH /v1/nutrition/shopping-lists/:weekStart` |

Pontos de entrada da alimentação: telas de alimentação no onboarding, aba Dieta, dica de pós-treino no resumo do treino.

## Notificações push (catálogo)

| Gatilho | Texto (pt-BR) | Destino |
| --- | --- | --- |
| Lembrete de treino | "Costas hoje. 52 min, 6 exercícios." | Hoje |
| Resumo pronto | "Resumo do treino B pronto. 1 recorde." | Resumo |
| Sequência em risco | "Faltam 2 treinos para manter 12 semanas." | Proteção |
| Check-in de lesão | "Como está o ombro direito?" | Check-in |
| Retrospectiva | "Seu novembro está pronto." | Retrospectiva |
| Desafio | "Faltam 3 treinos para passar o Rafa." | Desafio |
| Ajuste semanal | "Revisão da semana: mantemos 2.750 kcal." | Ajuste semanal |
| Suporte | "Marina respondeu no suporte." | Suporte |
| Cobrança | "Problema no pagamento. Atualize na loja." | Assinatura |
Máximo 1 push de engajamento por dia; transacionais (suporte, cobrança, resumo) não contam.
