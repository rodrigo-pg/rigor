# Decisões de produto em aberto

Além das decisões listadas em [README.md](README.md):

- **Conta que já tem plano ao vincular anonimato:** a prévia conserva o plano da conta registrada. Para a v1, mostrar os dois planos e pedir confirmação explícita antes de substituir o existente, preservando o histórico anterior.
- **Lesão sem exercício compatível:** a prévia exclui o movimento e não recomenda um substituto que conflite com as restrições. Validar com o responsável técnico como reapresentar o dia e quando recomendar avaliação profissional.
- **Prévia local e conta:** manter a prévia isolada e sem migração implícita; se houver importação no futuro, pedir confirmação e separar dados sensíveis por finalidade.

## Modo foco

- O bloqueio de apps exige o entitlement Family Controls da Apple (pedido externo, M0.9) e acesso de uso no Android. Enquanto não houver aprovação, a tela existe com a flag `EXPO_PUBLIC_FOCUS_MODE=false`, conforme o critério do M9.4. Sugestão: solicitar o entitlement antes de implementar o módulo nativo.

## Desafios

- **"Desafio vencido" (+300 XP):** a documentação não define o vencedor. Adotada a opção conservadora: ao encerrar, vence quem tem a maior pontuação, desde que atinja a meta; empates dividem a vitória (cada um recebe +300 XP uma vez por grupo). Sessões sincronizadas depois do encerramento entram no ranking, mas não reabrem a premiação. Sugestão: validar com produto se a meta individual, sozinha, também deve contar como vitória.
- **"Rankings mensais" (cron de dia 1):** sem definição de telas ou dados além da linha do cron em `04-modulos.md`. Hoje cada desafio dura 30 dias e tem ranking próprio. Pendente decidir se haverá ranking mensal consolidado entre grupos ou por academia, e o que ele mostra.
