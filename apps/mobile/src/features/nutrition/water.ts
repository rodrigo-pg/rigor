import { waterTarget } from "@rigor/domain/water";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";
import { onboarding } from "../onboarding";
import { todayDate } from ".";

type WaterLog = { id: string; ml: number; at: string };
type Local = { days: Record<string, WaterLog[]> };
/** Water logs in the local preview (no account). */
export const waterLocal = create<Local>()(
  persist<Local>(() => ({ days: {} }), {
    name: "rigor-water-v1",
    storage: createJSONStorage(() => storage),
  }),
);
export function resetWater() {
  waterLocal.setState({ days: {} });
}
/** Raised when the API needs the health_data consent before logging. */
export class WaterConsentRequired extends Error {}

/** Today's water: logs, total, target and actions. */
export function useWater(date = todayDate()) {
  const cache = useQueryClient();
  const key = ["water", date] as const;
  const profile = onboarding((s) => s.profile);
  const program = onboarding((s) => s.program);
  const localDay = waterLocal((s) => s.days[date]);
  const weekday = new Date(`${date}T12:00:00`).getDay() || 7;
  const training = program?.days.find((day) => day.weekday === weekday);
  const target = profile
    ? waterTarget(profile.weightKg, training?.durationMin ?? 0)
    : 2000;
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.nutrition.water.days({ date }).get();
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      return result.data;
    },
  });
  const items = backendEnabled ? (query.data?.items ?? []) : (localDay ?? []);
  const totalMl = items.reduce((sum, item) => sum + item.ml, 0);
  const done = () => cache.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: async (ml: number) => {
      const id = randomUUID();
      if (!backendEnabled) {
        waterLocal.setState((s) => ({
          days: {
            ...s.days,
            [date]: [
              ...(s.days[date] ?? []),
              { id, ml, at: new Date().toISOString() },
            ],
          },
        }));
        return;
      }
      const result = await api.v1.nutrition.water.post({ id, date, ml });
      if (result.status === 403) throw new WaterConsentRequired();
      if (result.error) throw new Error();
    },
    onSuccess: done,
  });
  const undo = useMutation({
    mutationFn: async () => {
      const last = items.at(-1);
      if (!last) return;
      if (!backendEnabled) {
        waterLocal.setState((s) => ({
          days: { ...s.days, [date]: (s.days[date] ?? []).slice(0, -1) },
        }));
        return;
      }
      const result = await api.v1.nutrition.water
        .logs({ id: last.id })
        .delete();
      if (result.error) throw new Error();
    },
    onSuccess: done,
  });
  const reminder = useMutation({
    mutationFn: async (on: boolean) => {
      const result = await api.v1.nutrition.water.reminder.put({ on });
      if (result.error) throw new Error();
    },
    onSuccess: done,
  });
  const allow = useMutation({
    mutationFn: async () => {
      const result = await api.v1.me.consents.post({
        purpose: "health_data",
        granted: true,
        version: "v1",
      });
      if (result.error) throw new Error();
    },
  });
  return {
    items,
    totalMl,
    target,
    reminderOn: query.data?.reminder ?? true,
    query,
    add,
    undo,
    reminder,
    allow,
  };
}
