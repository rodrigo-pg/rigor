# Progresso da implementação

A ordem de trabalho desta entrega foi **mobile primeiro, API depois**. Este registro descreve a cobertura da prévia; não declara os marcos completos sem os aceites do plano. Nenhum PR ou staging foi publicado neste ambiente.

| Marco | Itens trabalhados | Estado da prévia |
| --- | --- | --- |
| M0 | 1, 2, 3, 6, 7 | Monorepo, Expo Router, tokens e fontes, componentes nativos, API, Swagger, migração Postgres/RLS e imagem Docker. Worker e outbox transacional com retenção das chaves de idempotência, deduplicação, retry e dead-letter, eventos de treino e verificação de fronteiras dos módulos no `check`. Pendentes handlers de produto, crons de domínio, ambiente EAS/staging e observabilidade completa. |
| M1 | parcial | JWT, anônimo, OTP, claim, login nativo Apple/Google configurável, credencial Apple cifrada e revogada na exclusão, saída, exclusão e exportação ZIP solicitada no app. Pendentes homologação dos provedores, escolha de estratégia no claim, fila de exclusão/exportação, envio do ZIP por e-mail e exportação social detalhada. |
| M2 | parcial | Catálogo inicial de 18 exercícios, busca, filtros, calculadora e gerenciamento de academias com equipamentos, anilhas e ativação. Sem mídia, 150 exercícios, faixas customizadas ou recordes por academia. |
| M3 | 1–3 | Onboarding com rascunho persistente, gerador de plano, estudos e validação. A API persiste um plano e perfil em JSONB por usuário; o modelo normalizado do documento 05 está pendente. |
| M4 | 1–3 | Hoje, ajuste por duração, treino, justificativa, anilhas, descanso, esforço, trocas, resumo determinístico e fila de sincronização. Conclusão usa o comando `complete` no lote `/commands`. Abandono manual e expiração após seis horas não consomem cota. Sessões concluídas offline antes do prazo ainda sincronizam se não houver treino substituto. Aquecimento para exercícios principais e recordes globais de carga, 1RM estimado, repetições e volume no resumo. Check-ins de lesão pelo app alteram o plano com revisão quinzenal. Pendentes modos de progressão, notificações, recordes por academia e histórico normalizado de check-ins. |
| M6/M9 | parcial | Histórico local, registro de peso e retrospectiva de cinco telas. XP por treino, recorde de carga, semana completa e medalhas, com leitura na API e cálculo local. Fotos privadas por pose, comparação, exportação local e exclusão individual/da conta. Upload autenticado pela API, leitura assinada e limpeza de uploads incompletos; Supabase Storage real ainda não homologado. Pendentes retrospectiva servidor/Premium, proteção de sequência, notificações e modo foco. HealthKit/Health Connect adiados. |
| M5 | 1–2 parciais | Cota do servidor, região, paywall, compra e restauração via SDK, confirmação de entitlement e webhook deduplicado. Cota atrás de flag; falta homologação nas lojas, jobs assíncronos do webhook e link de termos/privacidade de produção. |
| M7 | 1–2 parciais | Resumo opcional via OpenAI Responses com consentimento por solicitação, dados agregados, schema, validação e fallback. Execução síncrona, não via worker; outros recursos de IA pendentes. |
| M8 | parcial | Metas, preferências, diário manual, cardápio determinístico por data com substituições e lista de compras semanal consolidada com marcações sincronizadas, leitura de código de barras via Open Food Facts. Reconhecimento por foto Premium com consentimento por imagem, OpenAI Vision, cálculo pelo catálogo e revisão antes de salvar. Revisão semanal sob demanda com tendência, aderência, proteína e ajuste confirmado pela pessoa; pesagens manuais sincronizadas com consentimento. Pendentes importação completa da TACO, seleção por IA, cron e notificações, armazenamento assinado e validação nutricional profissional. |
| M10 | parcial | Grupos e feed privados com posts, resumo de treino verificado, comentários, reações, denúncias e ocultação após três denúncias distintas. Editor local com quatro modelos, figurinhas, foto e PNG compartilhável. Convites com deep link no app autenticado e código como alternativa. Pendentes feed por follows, mídia publicada, fila de revisão de denúncias e integração direta com Instagram Stories. |
| M12 | pendente | Homologação, validação visual em aparelhos e lançamento. |
| M11 e integrações de saúde | adiado a pedido | Suporte e HealthKit/Health Connect ficam fora desta etapa. |

A tela de recorde mostra melhorias de carga em relação ao histórico local. Recordes por academia e demais tipos de recorde ainda não foram implementados.

## Verificação realizada

- `bun run check`: Biome e TypeScript no monorepo.
- `bun test` com `TEST_DATABASE_URL`: domínio, JWT, RLS, claim, comandos idempotentes, cota/Premium e webhook, privacidade do diário e dos grupos, resumo com adaptador de IA de teste em Postgres.
- Expo export para iOS, Android e web. Exportar bundle não substitui build/execução em aparelho.
- Smoke test em navegador de 390 × 844: boas-vindas → onboarding → plano → treino → registro de série com rede interrompida → descanso → retorno ao treino. A tela de boas-vindas foi comparada à referência; não foi feita validação visual de todas as pranchas em simulador.

- Smoke test web: configurar alimentação, gerar e salvar cardápio, marcar item de compras, concluir treino e exportar PNG de story de 1080 × 1920. Leitor e compartilhamento nativos ainda não foram homologados em aparelhos.

Não usar a prévia com dados reais de saúde. Permissões, consentimentos completos, revogação, retenção, publicação e validações profissionais ainda são requisitos de lançamento.
