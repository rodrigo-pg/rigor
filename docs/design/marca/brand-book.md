# Rigor: brand book

**Rigor** é o diário de treino com IA para quem treina musculação a sério. O app monta o treino, registra cada série e diz exatamente quanto subir na próxima, com base no que você realmente fez. Nasce no Brasil e foi pensado para o mundo.

> **Motivação acaba. Rigor fica.**
> *Motivation fades. Rigor stays.*

Este documento é a referência da marca: o que a Rigor é, como ela fala e como ela se apresenta. As seções **Tom de voz** e **Logo** detalham cada parte. Cores, tipografia, espaçamentos e raios estão nos tokens deste sistema.

---

## 1. A marca em uma frase

A Rigor transforma cada série registrada em método: precisão no lugar do achismo, todo treino.

## 2. Por que "Rigor"

- **Funciona em qualquer idioma.** Rigor (português e espanhol), *rigor* (inglês), *rigore* (italiano), *rigueur* (francês). Mesmo sentido, quase a mesma pronúncia.
- **É a promessa do produto.** Disciplina, precisão e método. É o oposto de treinar no achismo e é o que a IA entrega.
- **Soa premium e forte.** Cinco letras, duas sílabas, consoantes duras. Tem peso de marca de relógio ou de carro, não de app genérico.
- **Vem com uma frase pronta para viralizar.** "Motivação acaba. Rigor fica." Funciona como bordão, legenda, camiseta e filtro de stories.

## 3. Posicionamento

| | |
| --- | --- |
| **Para quem** | Quem treina musculação de 3 a 6 vezes por semana: do intermediário que estagnou ao iniciante que quer fazer certo desde o começo. |
| **O problema** | Treinar no achismo: repetir a mesma ficha por meses, não lembrar quanto levantou na semana passada, planilha abandonada, personal caro demais. |
| **A promessa** | Você sempre sabe o que fazer hoje e consegue provar que está evoluindo. |
| **Como entrega** | Treino montado por IA a partir de objetivo, nível, equipamento e agenda. Registro rápido de cada série. Ajuste automático de carga, volume e descanso a cada treino. |
| **Por que acreditar** | Recomendações baseadas em ciência do treinamento e nos seus próprios dados, sempre explicadas em uma frase. |
| **Diferencial** | Lançado em português de academia brasileira (kg, vírgula decimal, preço em reais) e pronto para inglês e espanhol desde o primeiro dia. |

## 4. Pilares

1. **Precisão.** Toda sugestão tem número e motivo. Se a IA mandou subir 2,5 kg, ela diz por quê.
2. **Progresso provado.** O histórico é o produto. Recordes, tendências e volume aparecem com clareza, sem enfeite.
3. **Disciplina sem drama.** Constância vale mais que intensidade de um dia. Sem culpa por treino perdido: o plano se ajusta.
4. **Força de verdade.** Fala a língua de quem treina pesado: série, rep, falha, deload, PR.

## 5. Personalidade

| A Rigor é | A Rigor não é |
| --- | --- |
| Precisa e técnica, falando simples | Acadêmica ou cheia de jargão |
| Confiante e sóbria | Arrogante ou "maromba tóxica" |
| Direta | Fria ou robótica |
| Exigente na medida | Punitiva ou culpabilizadora |
| Premium | Luxuosa ou distante |

Pense num treinador de elite que anota tudo, fala pouco e acerta sempre.

## 6. Mensagens-chave

- **Assinatura:** Motivação acaba. Rigor fica. / *Motivation fades. Rigor stays.*
- **Descritor:** Treine com rigor. / *Train with rigor.*
- **Pitch (1 frase):** A Rigor monta o seu treino com IA, registra cada série e diz exatamente quanto subir na próxima.
- **Pitch (curto):** Cansou de repetir a mesma ficha e não saber se está evoluindo? A Rigor usa o seu histórico para planejar cada treino: exercícios, séries, reps e carga. Você treina e registra. A progressão é com a gente.
- **Linhas de campanha:** "Mais carga, menos achismo." · "Seu treino tem memória." · "Rigor não tira folga. O deload está no plano." · "Achismo não levanta peso."

## 7. Fundamentos visuais

**A ideia central: aço.** Preto frio, prata e um único vermelho intenso, como o acabamento de um carro esportivo ou de uma barra olímpica. O vermelho aparece só no que importa: a próxima ação, o recorde, a barra do símbolo.

### Cor
- **Base:** `fundo`, `superficie`, `superficie-2`, `linha`, `texto`, `texto-suave`. O app nasce no **tema escuro** (uso na academia, entre séries). O claro é para web, materiais e quem preferir.
- **Identidade:** `vermelho`, com **uma ação em vermelho por tela**. Texto sobre vermelho é sempre `sobre-vermelho` (preto). Para vermelho em texto, use `vermelho-texto`. `vermelho-suave` é o fundo do cartão de sugestão da IA.
- **Dados:** o dado mais recente ou o recorde em `vermelho`, o histórico em `texto-suave` ou `linha`, e comparações em `gelo`. Vermelho e gelo também diferem em luminosidade, então continuam distinguíveis para daltônicos.
- **Estados:** `sucesso` para série concluída e meta batida. `atencao` (âmbar) para erro, dor e queda. O vermelho é da marca e não significa erro.
- **Proporção em peças:** ~75% preto/aço, ~20% texto claro e prata, ~5% vermelho.

### Tipografia
- **Barlow Condensed** (700) para títulos, **sempre em caixa alta**, e para números grandes (sugestão de carga, recordes). Condensada, alta e firme, como as placas de uma academia.
- **Inter** (400/500/600) para texto, interface e números de tabela, com **algarismos tabulares** para as séries alinharem em coluna. Zero limpo, sem ponto nem barra.
- Unidade sempre menor e em `texto-suave`: **65** kg × **8**.

### Forma
- Cantos arredondados e firmes: `radius-sm` em campos, `radius-md` em botões, `radius-lg` em cartões, `radius-xl` em folhas. Botões não são pílula.
- Bordas de 1 px em `linha` em vez de sombras. Profundidade vem da escala de superfícies.
- Grade de 4 px; margem lateral de tela de `space-5`.

### Gráficos
- Barras sólidas com topo levemente arredondado. Rótulos em Inter, números tabulares.
- Só um destaque em vermelho por gráfico.

### Fotografia
- Academia de verdade, luz dura e lateral, alto contraste, quase monocromática: metal, giz, anilhas, mãos na barra, rosto concentrado. Pessoas comuns treinando pesado, nada de capa de revista.
- Tratamento frio e dessaturado, para o vermelho da interface ser a única cor forte.
- Nada de ilustração 3D, emojis como ícone ou gradientes roxo/azul de "app de IA".

### Iconografia
- Traço de 1,75 px, cantos e terminações arredondados, grade de 24 px. Ícones em `texto` ou `texto-suave`; vermelho só no ícone da aba ativa.

## 8. Como usar este sistema

- Os logos estão em **Logos**: assinatura para fundo escuro, para fundo claro e mono, símbolo e ícone do app. As regras de uso estão na seção **Logo**.
- Microcopy, exemplos e o que evitar estão na seção **Tom de voz**.
- Cada token tem uma nota de uso que diz onde ele é legível. Siga a nota.
