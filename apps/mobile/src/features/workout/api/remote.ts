import type { Command } from "@rigor/shared-types";
import { api } from "../../../lib/api";
import type { Place } from "../store";

export async function startTraining(
  clientId: string,
  durationMin?: number,
  place?: Place,
  dayIndex?: number,
) {
  const result = await api.v1.training.sessions.post({
    clientId,
    durationMin,
    date: new Date().toISOString().slice(0, 10),
    ...(dayIndex !== undefined ? { dayIndex } : {}),
    // The API adapts the day to the place (a saved gym or a ready-made kit).
    ...(place
      ? {
          place:
            place.kind === "gym"
              ? { kind: "gym" as const, gymId: place.gymId ?? "" }
              : { kind: place.kind },
        }
      : {}),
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
