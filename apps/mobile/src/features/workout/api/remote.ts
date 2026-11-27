import type { Command } from "@rigor/shared-types";
import { api } from "../../../lib/api";

export async function startTraining(clientId: string, durationMin?: number) {
  const result = await api.v1.training.sessions.post({
    clientId,
    durationMin,
    date: new Date().toISOString().slice(0, 10),
  });
  if (result.status === 402) throw new Error("BILLING_FREE_QUOTA_EXCEEDED");
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Não deu para iniciar o treino.");
  return result.data;
}
export async function sendCommands(id: string, commands: Command[]) {
  const result = await api.v1.training
    .sessions({ id })
    .commands.post({ commands });
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Não deu para sincronizar o treino.");
  return result.data;
}
