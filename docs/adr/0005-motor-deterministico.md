# 0005 — Motor de treino determinístico

**Estado:** Aceito.

## Contexto

Carga, progressão e calorias precisam ser reproduzíveis, explicáveis e utilizáveis sem IA.

## Decisão

Aplicar regras puras de `packages/domain` a entradas validadas. IA é opcional: redige linguagem a partir dos resultados do motor, interpreta imagem com confirmação da pessoa ou escolhe entre alternativas pré-validadas. Não prescreve carga, séries ou calorias.

## Consequências

Regras têm testes determinísticos. A app pode usar cálculo local e a API continua sendo a fonte de verdade na sincronização. Respostas de IA são validadas; o resultado determinístico continua disponível sem provedor. Recursos que enviam imagens ou dados pessoais exigem consentimento aplicável.
