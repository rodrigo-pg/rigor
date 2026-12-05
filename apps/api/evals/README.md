# Evals de IA

`bun --cwd apps/api run evals <recurso>` roda os casos de `evals/<recurso>/cases.json` contra os modelos de `OPENAI_MODEL_TEXT` e `OPENAI_MODEL_VISION`. Não roda no CI: rode ao trocar modelo ou versão de prompt (`src/platform/prompts.ts`) e anote o resultado no PR.

| Recurso           | Critério de aprovação por caso                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `workout_summary` | Saída válida no schema, sem números e dentro dos limites de tamanho (o adaptador rejeita o resto) |
| `meal_plan`       | Todas as escolhas existem na lista e o cardápio validado fica na meta (`source: selected`)        |
| `meal_photo`      | Encontra ≥ 80% dos alimentos rotulados e erro médio de gramas ≤ 30%                               |
| `stack_scan`      | Unidade e valores iguais aos rotulados                                                            |

Os casos de foto (`meal_photo`, `stack_scan`) precisam de imagens reais rotuladas, colocadas ao lado do `cases.json` com `{ "name", "image": "arquivo.jpg", "expected": … }`. Ainda não há imagens rotuladas: não use fotos de rosto nem de progresso.
