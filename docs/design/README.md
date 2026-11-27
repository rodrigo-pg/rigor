# Design das telas

Exportado do canvas **"Rigor — telas do app"** (direção visual Aço). É a referência visual obrigatória para implementar as telas do app.

## Como usar

- `telas/<fluxo>/<nn-nome>.png` — imagem de cada tela (celular 390 × 844 pt exportado em 2×; cards de compartilhar 1080 px em 1×). **Use para conferir o resultado visual.**
- `fonte/<fluxo>/<nn-nome>.dc.html` — o HTML da prancha, com estilos inline. **É a fonte das medidas exatas:** espaçamentos, tamanhos de fonte, raios, cores, ordem dos elementos e textos. Abra no navegador para ver (as fontes vêm do Google Fonts) ou leia o código.
- `marca/` — tokens do design system (`tokens.json`), logos em SVG, fontes (Barlow Condensed e Inter), brand book, tom de voz e regras do logo.

Regras ao implementar:
1. **Não copie o HTML para o app.** Recrie cada tela com os componentes de `apps/mobile/src/ui` e os tokens de `packages/design-tokens` (gerado a partir de `marca/tokens.json`). Os hex no HTML correspondem aos tokens do tema escuro: `#0A0B0D` fundo, `#14161A` superficie, `#1C1F24` superficie-2, `#272B31` linha, `#F5F6F7` texto, `#9AA1A9` texto-suave, `#E5484D` vermelho, `#FF7377` vermelho-texto, `#2B1416` vermelho-suave, `#A8C7FA` gelo, `#16233A` gelo-suave, `#4CC38A` sucesso, `#FFB224` atenção.
2. 1 px do HTML = 1 pt no React Native.
3. Textos e números das telas são **exemplos** (nomes de pessoas, cargas, preços `R$ [ANUAL]`/`R$ [MENSAL]`, criadores fictícios). Textos de interface viram chaves de i18n com o mesmo conteúdo.
4. Áreas cinza com rótulo entre colchetes (ex.: `[Foto do treino]`, `[Câmera]`, `[Vídeo do treinador]`) são marcadores de mídia real.
5. Ícones são SVG de traço 1,75 px desenhados inline; no app, use uma biblioteca de ícones de traço com aparência equivalente (ex.: Lucide) e padronize em `ui/Icon`.
6. O mapa tela → rota → endpoints está em [../10-telas-e-fluxos.md](../10-telas-e-fluxos.md).


## Fluxo 1 · Onboarding

### 00 · Boas vindas
Prancha `OnbBemVindo` · 390×844 · fonte: [`fonte/1-onboarding/00-boas-vindas.dc.html`](fonte/1-onboarding/00-boas-vindas.dc.html)

![Boas vindas](telas/1-onboarding/00-boas-vindas.png)

### 01 · Objetivo
Prancha `OnbObjetivo` · 390×844 · fonte: [`fonte/1-onboarding/01-objetivo.dc.html`](fonte/1-onboarding/01-objetivo.dc.html)

![Objetivo](telas/1-onboarding/01-objetivo.png)

### 02 · Experiencia
Prancha `OnbExperiencia` · 390×844 · fonte: [`fonte/1-onboarding/02-experiencia.dc.html`](fonte/1-onboarding/02-experiencia.dc.html)

![Experiencia](telas/1-onboarding/02-experiencia.png)

### 03 · Sobre voce
Prancha `OnbSobreVoce` · 390×844 · fonte: [`fonte/1-onboarding/03-sobre-voce.dc.html`](fonte/1-onboarding/03-sobre-voce.dc.html)

![Sobre voce](telas/1-onboarding/03-sobre-voce.png)

### 04 · Rotina
Prancha `OnbRotina` · 390×844 · fonte: [`fonte/1-onboarding/04-rotina.dc.html`](fonte/1-onboarding/04-rotina.dc.html)

![Rotina](telas/1-onboarding/04-rotina.png)

### 05 · Onde treina
Prancha `OnbAcademia` · 390×844 · fonte: [`fonte/1-onboarding/05-onde-treina.dc.html`](fonte/1-onboarding/05-onde-treina.dc.html)

![Onde treina](telas/1-onboarding/05-onde-treina.png)

### 06 · Equipamentos e anilhas
Prancha `OnbEquipamentos` · 390×844 · fonte: [`fonte/1-onboarding/06-equipamentos-e-anilhas.dc.html`](fonte/1-onboarding/06-equipamentos-e-anilhas.dc.html)

![Equipamentos e anilhas](telas/1-onboarding/06-equipamentos-e-anilhas.png)

### 07 · Lesoes
Prancha `OnbLesoes` · 390×844 · fonte: [`fonte/1-onboarding/07-lesoes.dc.html`](fonte/1-onboarding/07-lesoes.dc.html)

![Lesoes](telas/1-onboarding/07-lesoes.png)

### 08 · Cargas atuais
Prancha `OnbCargas` · 390×844 · fonte: [`fonte/1-onboarding/08-cargas-atuais.dc.html`](fonte/1-onboarding/08-cargas-atuais.dc.html)

![Cargas atuais](telas/1-onboarding/08-cargas-atuais.png)

### 09 · Saude e lembretes
Prancha `OnbSaude` · 390×844 · fonte: [`fonte/1-onboarding/09-saude-e-lembretes.dc.html`](fonte/1-onboarding/09-saude-e-lembretes.dc.html)

![Saude e lembretes](telas/1-onboarding/09-saude-e-lembretes.png)

### 10 · Montando o plano
Prancha `OnbGerando` · 390×844 · fonte: [`fonte/1-onboarding/10-montando-o-plano.dc.html`](fonte/1-onboarding/10-montando-o-plano.dc.html)

![Montando o plano](telas/1-onboarding/10-montando-o-plano.png)

### 11 · Plano pronto
Prancha `OnbPlano` · 390×844 · fonte: [`fonte/1-onboarding/11-plano-pronto.dc.html`](fonte/1-onboarding/11-plano-pronto.dc.html)

![Plano pronto](telas/1-onboarding/11-plano-pronto.png)

### 11a · Por que esse plano
Prancha `OnbCiencia` · 390×844 · fonte: [`fonte/1-onboarding/11a-por-que-esse-plano.dc.html`](fonte/1-onboarding/11a-por-que-esse-plano.dc.html)

![Por que esse plano](telas/1-onboarding/11a-por-que-esse-plano.png)

### 11b · Detalhe do principio
Prancha `OnbCienciaDetalhe` · 390×844 · fonte: [`fonte/1-onboarding/11b-detalhe-do-principio.dc.html`](fonte/1-onboarding/11b-detalhe-do-principio.dc.html)

![Detalhe do principio](telas/1-onboarding/11b-detalhe-do-principio.png)

### 12 · Criar conta
Prancha `OnbConta` · 390×844 · fonte: [`fonte/1-onboarding/12-criar-conta.dc.html`](fonte/1-onboarding/12-criar-conta.dc.html)

![Criar conta](telas/1-onboarding/12-criar-conta.png)


## Fluxo 2 · Motor de treino

### 01 · Hoje
Prancha `TrHoje` · 390×844 · fonte: [`fonte/2-motor-de-treino/01-hoje.dc.html`](fonte/2-motor-de-treino/01-hoje.dc.html)

![Hoje](telas/2-motor-de-treino/01-hoje.png)

### 02 · Ajustar treino
Prancha `TrAjustes` · 390×844 · fonte: [`fonte/2-motor-de-treino/02-ajustar-treino.dc.html`](fonte/2-motor-de-treino/02-ajustar-treino.dc.html)

![Ajustar treino](telas/2-motor-de-treino/02-ajustar-treino.png)

### 03 · Serie em andamento
Prancha `TrSerie` · 390×844 · fonte: [`fonte/2-motor-de-treino/03-serie-em-andamento.dc.html`](fonte/2-motor-de-treino/03-serie-em-andamento.dc.html)

![Serie em andamento](telas/2-motor-de-treino/03-serie-em-andamento.png)

### 04 · Por que esse peso
Prancha `TrPorque` · 390×844 · fonte: [`fonte/2-motor-de-treino/04-por-que-esse-peso.dc.html`](fonte/2-motor-de-treino/04-por-que-esse-peso.dc.html)

![Por que esse peso](telas/2-motor-de-treino/04-por-que-esse-peso.png)

### 05 · Calculadora de anilhas
Prancha `TrAnilhas` · 390×844 · fonte: [`fonte/2-motor-de-treino/05-calculadora-de-anilhas.dc.html`](fonte/2-motor-de-treino/05-calculadora-de-anilhas.dc.html)

![Calculadora de anilhas](telas/2-motor-de-treino/05-calculadora-de-anilhas.png)

### 06 · Descanso
Prancha `TrDescanso` · 390×844 · fonte: [`fonte/2-motor-de-treino/06-descanso.dc.html`](fonte/2-motor-de-treino/06-descanso.dc.html)

![Descanso](telas/2-motor-de-treino/06-descanso.png)

### 07 · Avaliacao de esforco
Prancha `TrEsforco` · 390×844 · fonte: [`fonte/2-motor-de-treino/07-avaliacao-de-esforco.dc.html`](fonte/2-motor-de-treino/07-avaliacao-de-esforco.dc.html)

![Avaliacao de esforco](telas/2-motor-de-treino/07-avaliacao-de-esforco.png)

### 08 · Trocar exercicio
Prancha `TrTrocar` · 390×844 · fonte: [`fonte/2-motor-de-treino/08-trocar-exercicio.dc.html`](fonte/2-motor-de-treino/08-trocar-exercicio.dc.html)

![Trocar exercicio](telas/2-motor-de-treino/08-trocar-exercicio.png)

### 09 · Treino concluido
Prancha `TrResumo` · 390×844 · fonte: [`fonte/2-motor-de-treino/09-treino-concluido.dc.html`](fonte/2-motor-de-treino/09-treino-concluido.dc.html)

![Treino concluido](telas/2-motor-de-treino/09-treino-concluido.png)

### 10 · Recorde
Prancha `Recorde` · 390×844 · fonte: [`fonte/2-motor-de-treino/10-recorde.dc.html`](fonte/2-motor-de-treino/10-recorde.dc.html)

![Recorde](telas/2-motor-de-treino/10-recorde.png)


## Fluxo 3 · Assinatura

### 01 · Aviso ultimo gratis
Prancha `AsAviso` · 390×844 · fonte: [`fonte/3-assinatura/01-aviso-ultimo-gratis.dc.html`](fonte/3-assinatura/01-aviso-ultimo-gratis.dc.html)

![Aviso ultimo gratis](telas/3-assinatura/01-aviso-ultimo-gratis.png)

### 02 · Paywall
Prancha `AsPaywall` · 390×844 · fonte: [`fonte/3-assinatura/02-paywall.dc.html`](fonte/3-assinatura/02-paywall.dc.html)

![Paywall](telas/3-assinatura/02-paywall.png)

### 03 · Assinatura ativa
Prancha `AsSucesso` · 390×844 · fonte: [`fonte/3-assinatura/03-assinatura-ativa.dc.html`](fonte/3-assinatura/03-assinatura-ativa.dc.html)

![Assinatura ativa](telas/3-assinatura/03-assinatura-ativa.png)


## Fluxo 4 · Exercícios e conteúdo

### 01 · Biblioteca
Prancha `CoBiblioteca` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/01-biblioteca.dc.html`](fonte/4-exercicios-e-conteudo/01-biblioteca.dc.html)

![Biblioteca](telas/4-exercicios-e-conteudo/01-biblioteca.png)

### 02 · Exercicio
Prancha `CoExercicio` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/02-exercicio.dc.html`](fonte/4-exercicios-e-conteudo/02-exercicio.dc.html)

![Exercicio](telas/4-exercicios-e-conteudo/02-exercicio.png)

### 03 · Analise gravando
Prancha `CoAnaliseGravar` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/03-analise-gravando.dc.html`](fonte/4-exercicios-e-conteudo/03-analise-gravando.dc.html)

![Analise gravando](telas/4-exercicios-e-conteudo/03-analise-gravando.png)

### 04 · Analise resultado
Prancha `CoAnaliseResultado` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/04-analise-resultado.dc.html`](fonte/4-exercicios-e-conteudo/04-analise-resultado.dc.html)

![Analise resultado](telas/4-exercicios-e-conteudo/04-analise-resultado.png)

### 05 · Planos
Prancha `CoPlanos` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/05-planos.dc.html`](fonte/4-exercicios-e-conteudo/05-planos.dc.html)

![Planos](telas/4-exercicios-e-conteudo/05-planos.png)

### 06 · Plano de criador
Prancha `CoPlanoDetalhe` · 390×844 · fonte: [`fonte/4-exercicios-e-conteudo/06-plano-de-criador.dc.html`](fonte/4-exercicios-e-conteudo/06-plano-de-criador.dc.html)

![Plano de criador](telas/4-exercicios-e-conteudo/06-plano-de-criador.png)


## Fluxo 5 · Progresso e saúde

### 01 · Visao geral
Prancha `PgVisao` · 390×844 · fonte: [`fonte/5-progresso-e-saude/01-visao-geral.dc.html`](fonte/5-progresso-e-saude/01-visao-geral.dc.html)

![Visao geral](telas/5-progresso-e-saude/01-visao-geral.png)

### 02 · Forca
Prancha `PgForca` · 390×844 · fonte: [`fonte/5-progresso-e-saude/02-forca.dc.html`](fonte/5-progresso-e-saude/02-forca.dc.html)

![Forca](telas/5-progresso-e-saude/02-forca.png)

### 03 · Prontidao
Prancha `PgProntidao` · 390×844 · fonte: [`fonte/5-progresso-e-saude/03-prontidao.dc.html`](fonte/5-progresso-e-saude/03-prontidao.dc.html)

![Prontidao](telas/5-progresso-e-saude/03-prontidao.png)

### 04 · Medidas
Prancha `PgMedidas` · 390×844 · fonte: [`fonte/5-progresso-e-saude/04-medidas.dc.html`](fonte/5-progresso-e-saude/04-medidas.dc.html)

![Medidas](telas/5-progresso-e-saude/04-medidas.png)

### 05 · Fotos
Prancha `PgFotos` · 390×844 · fonte: [`fonte/5-progresso-e-saude/05-fotos.dc.html`](fonte/5-progresso-e-saude/05-fotos.dc.html)

![Fotos](telas/5-progresso-e-saude/05-fotos.png)

### 06 · Retrospectiva
Prancha `PgRetro` · 390×844 · fonte: [`fonte/5-progresso-e-saude/06-retrospectiva.dc.html`](fonte/5-progresso-e-saude/06-retrospectiva.dc.html)

![Retrospectiva](telas/5-progresso-e-saude/06-retrospectiva.png)


## Fluxo 6 · Gamificação, social e compartilhar

### 01 · Feed
Prancha `SoFeed` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/01-feed.dc.html`](fonte/6-gamificacao-e-social/01-feed.dc.html)

![Feed](telas/6-gamificacao-e-social/01-feed.png)

### 02 · Grupos
Prancha `SoGrupos` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/02-grupos.dc.html`](fonte/6-gamificacao-e-social/02-grupos.dc.html)

![Grupos](telas/6-gamificacao-e-social/02-grupos.png)

### 03 · Desafio
Prancha `SoDesafio` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/03-desafio.dc.html`](fonte/6-gamificacao-e-social/03-desafio.dc.html)

![Desafio](telas/6-gamificacao-e-social/03-desafio.png)

### 04 · Nivel e medalhas
Prancha `SoNivel` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/04-nivel-e-medalhas.dc.html`](fonte/6-gamificacao-e-social/04-nivel-e-medalhas.dc.html)

![Nivel e medalhas](telas/6-gamificacao-e-social/04-nivel-e-medalhas.png)

### 05 · Protecao de sequencia
Prancha `PgSequencia` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/05-protecao-de-sequencia.dc.html`](fonte/6-gamificacao-e-social/05-protecao-de-sequencia.dc.html)

![Protecao de sequencia](telas/6-gamificacao-e-social/05-protecao-de-sequencia.png)

### 06 · Editor de story
Prancha `SoEditor` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/06-editor-de-story.dc.html`](fonte/6-gamificacao-e-social/06-editor-de-story.dc.html)

![Editor de story](telas/6-gamificacao-e-social/06-editor-de-story.png)

### 07 · Modo foco
Prancha `SoModoFoco` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/07-modo-foco.dc.html`](fonte/6-gamificacao-e-social/07-modo-foco.dc.html)

![Modo foco](telas/6-gamificacao-e-social/07-modo-foco.png)

### 08 · Compartilhar
Prancha `Compartilhar` · 390×844 · fonte: [`fonte/6-gamificacao-e-social/08-compartilhar.dc.html`](fonte/6-gamificacao-e-social/08-compartilhar.dc.html)

![Compartilhar](telas/6-gamificacao-e-social/08-compartilhar.png)

### 09 · Card story recorde
Prancha `CardRecorde` · 1080×1920 · fonte: [`fonte/6-gamificacao-e-social/09-card-story-recorde.dc.html`](fonte/6-gamificacao-e-social/09-card-story-recorde.dc.html)

![Card story recorde](telas/6-gamificacao-e-social/09-card-story-recorde.png)

### 10 · Card story progressao
Prancha `CardProgressao` · 1080×1920 · fonte: [`fonte/6-gamificacao-e-social/10-card-story-progressao.dc.html`](fonte/6-gamificacao-e-social/10-card-story-progressao.dc.html)

![Card story progressao](telas/6-gamificacao-e-social/10-card-story-progressao.png)

### 11 · Card feed semana
Prancha `CardSemana` · 1080×1350 · fonte: [`fonte/6-gamificacao-e-social/11-card-feed-semana.dc.html`](fonte/6-gamificacao-e-social/11-card-feed-semana.dc.html)

![Card feed semana](telas/6-gamificacao-e-social/11-card-feed-semana.png)

### 12 · Card adesivo sobre foto
Prancha `CardFoto` · 1080×1920 · fonte: [`fonte/6-gamificacao-e-social/12-card-adesivo-sobre-foto.dc.html`](fonte/6-gamificacao-e-social/12-card-adesivo-sobre-foto.dc.html)

![Card adesivo sobre foto](telas/6-gamificacao-e-social/12-card-adesivo-sobre-foto.png)


## Fluxo 7 · Perfil e suporte

### 01 · Perfil
Prancha `PfPerfil` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/01-perfil.dc.html`](fonte/7-perfil-e-suporte/01-perfil.dc.html)

![Perfil](telas/7-perfil-e-suporte/01-perfil.png)

### 02 · Academias
Prancha `PfAcademias` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/02-academias.dc.html`](fonte/7-perfil-e-suporte/02-academias.dc.html)

![Academias](telas/7-perfil-e-suporte/02-academias.png)

### 03 · Equipamentos da academia
Prancha `PfAcademiaDetalhe` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/03-equipamentos-da-academia.dc.html`](fonte/7-perfil-e-suporte/03-equipamentos-da-academia.dc.html)

![Equipamentos da academia](telas/7-perfil-e-suporte/03-equipamentos-da-academia.png)

### 04 · Check in de lesao
Prancha `PfLesao` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/04-check-in-de-lesao.dc.html`](fonte/7-perfil-e-suporte/04-check-in-de-lesao.dc.html)

![Check in de lesao](telas/7-perfil-e-suporte/04-check-in-de-lesao.png)

### 05 · Suporte
Prancha `PfSuporte` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/05-suporte.dc.html`](fonte/7-perfil-e-suporte/05-suporte.dc.html)

![Suporte](telas/7-perfil-e-suporte/05-suporte.png)

### 06 · Sugestoes
Prancha `PfSugestoes` · 390×844 · fonte: [`fonte/7-perfil-e-suporte/06-sugestoes.dc.html`](fonte/7-perfil-e-suporte/06-sugestoes.dc.html)

![Sugestoes](telas/7-perfil-e-suporte/06-sugestoes.png)


## Fluxo 8 · Alimentação

### 01 · Meta
Prancha `NuMeta` · 390×844 · fonte: [`fonte/8-alimentacao/01-meta.dc.html`](fonte/8-alimentacao/01-meta.dc.html)

![Meta](telas/8-alimentacao/01-meta.png)

### 02 · Preferencias
Prancha `NuPreferencias` · 390×844 · fonte: [`fonte/8-alimentacao/02-preferencias.dc.html`](fonte/8-alimentacao/02-preferencias.dc.html)

![Preferencias](telas/8-alimentacao/02-preferencias.png)

### 03 · Cardapio
Prancha `NuPlano` · 390×844 · fonte: [`fonte/8-alimentacao/03-cardapio.dc.html`](fonte/8-alimentacao/03-cardapio.dc.html)

![Cardapio](telas/8-alimentacao/03-cardapio.png)

### 04 · Alimentacao hoje
Prancha `NuHoje` · 390×844 · fonte: [`fonte/8-alimentacao/04-alimentacao-hoje.dc.html`](fonte/8-alimentacao/04-alimentacao-hoje.dc.html)

![Alimentacao hoje](telas/8-alimentacao/04-alimentacao-hoje.png)

### 05 · Foto da refeicao
Prancha `NuCamera` · 390×844 · fonte: [`fonte/8-alimentacao/05-foto-da-refeicao.dc.html`](fonte/8-alimentacao/05-foto-da-refeicao.dc.html)

![Foto da refeicao](telas/8-alimentacao/05-foto-da-refeicao.png)

### 06 · Refeicao reconhecida
Prancha `NuAnalise` · 390×844 · fonte: [`fonte/8-alimentacao/06-refeicao-reconhecida.dc.html`](fonte/8-alimentacao/06-refeicao-reconhecida.dc.html)

![Refeicao reconhecida](telas/8-alimentacao/06-refeicao-reconhecida.png)

### 07 · Ajuste semanal
Prancha `NuSemana` · 390×844 · fonte: [`fonte/8-alimentacao/07-ajuste-semanal.dc.html`](fonte/8-alimentacao/07-ajuste-semanal.dc.html)

![Ajuste semanal](telas/8-alimentacao/07-ajuste-semanal.png)

### 08 · Lista de compras
Prancha `NuCompras` · 390×844 · fonte: [`fonte/8-alimentacao/08-lista-de-compras.dc.html`](fonte/8-alimentacao/08-lista-de-compras.dc.html)

![Lista de compras](telas/8-alimentacao/08-lista-de-compras.png)
