# 00 — Produto

## Visão

A Rigor substitui o "achismo" no treino de musculação: o usuário responde um onboarding curto, recebe um plano de 8 semanas montado para o seu objetivo, equipamentos, agenda e lesões, e em cada treino o app diz exatamente quanto levantar e por quê. Cada série registrada alimenta o próximo treino.

**Promessa:** você sempre sabe o que fazer hoje e consegue provar que está evoluindo.

**Público:** quem treina musculação de 3 a 6 vezes por semana, do iniciante ao avançado. Lançamento no Brasil; interface em pt-BR, en e es desde a v1 (textos em pt-BR primeiro, chaves de tradução para os outros).

## Os 8 fluxos (todos na v1)

| # | Fluxo | Resumo |
| --- | --- | --- |
| 1 | Onboarding | Objetivo, experiência, dados corporais, rotina, academia, equipamentos e anilhas, lesões, cargas atuais, saúde e lembretes → plano gerado → "Por que esse plano?" (estudos) → criar conta |
| 2 | Motor de treino | Hoje (prontidão + treino do dia), ajustar duração/academia, série em andamento, "Por que esse peso?", calculadora de anilhas, descanso, avaliação de esforço, trocar exercício, resumo do treino por IA |
| 3 | Assinatura | Aviso no último treino grátis, paywall, assinatura ativa |
| 4 | Exercícios e conteúdo | Biblioteca com busca/filtros, exercício com vídeo offline, análise de execução por IA (gravar e resultado), planos recomendados e de criadores |
| 5 | Progresso e saúde | Visão geral (sequência, anéis musculares), pontuação de força, prontidão, medidas, fotos antes/depois, retrospectiva mensal |
| 6 | Gamificação e social | Feed, grupos, desafios com ranking, nível/XP/medalhas, proteção de sequência, editor de story, modo foco |
| 7 | Perfil e suporte | Perfil, academias, equipamentos personalizados (leitura de faixa de peso por foto), check-in de lesão, suporte (IA + humano), sugestões votáveis, metodologia |
| 8 | Alimentação | Meta calórica, preferências, cardápio do dia por IA, acompanhamento, foto da refeição, reconhecimento por IA, ajuste semanal, lista de compras |

Mapa tela a tela em [10-telas-e-fluxos.md](10-telas-e-fluxos.md).

## Regras de negócio centrais

### Plano e treino
- Um usuário tem **no máximo um programa ativo**. Gerar outro encerra o atual (status `replaced`).
- O programa define **dias, exercícios, séries e faixas de repetição**. O **motor de progressão** define **carga** e **reps-alvo** de cada sessão (ver [09](09-regras-e-algoritmos.md)).
- Toda carga sugerida é **arredondada para o que existe na academia ativa** (anilhas, faixa de máquina, halteres).
- O usuário pode alterar qualquer carga na hora; a alteração é registrada e entra no histórico.
- Toda sugestão de carga tem uma **justificativa** consultável ("Por que esse peso?").
- **Lesões** marcadas filtram exercícios por padrão de movimento; o app pergunta como está a cada 14 dias.
- **Duração do treino** limita as séries: corta primeiro séries de acessórios, depois acessórios inteiros; os exercícios principais ficam.
- **Recordes** são registrados por exercício, globais e por academia.
- Treino iniciado e não concluído em 6 h vira `abandoned` (séries feitas ficam no histórico).

### Assinatura
- Sem assinatura, o usuário pode **concluir 3 treinos** (5 se a região de cobrança for América do Sul). No último grátis aparece o aviso; ao tentar iniciar o seguinte, o paywall.
- O que é Premium: iniciar treino após a cota, análise de execução, cardápio e foto de refeição, retrospectiva, planos de criadores. **Sempre grátis:** ver histórico, progresso básico, biblioteca de exercícios, suporte, exportar e excluir dados.
- Teste grátis de 7 dias no plano anual.

### Alimentação
- Metas derivadas do objetivo de treino; dia de treino e dia de descanso têm metas diferentes.
- Ajuste semanal automático com mudanças graduais e pisos de segurança (ver [09](09-regras-e-algoritmos.md)).

### Social e gamificação
- Perfil social é **privado por padrão**; o usuário escolhe mostrar recordes/treinos no feed.
- Fotos de progresso **nunca** aparecem no feed sem ação explícita.
- XP: treino concluído +100, recorde +50, semana completa +200.

## Tom de voz (para todos os textos da interface)

Direto, número primeiro, sempre um porquê, sem exclamação em série, sem emoji na interface, vírgula decimal (62,5 kg), "×" entre séries e reps. Guia completo no design system "Rigor" (seção Tom de voz).
