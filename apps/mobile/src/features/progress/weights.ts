import { localDate } from "@rigor/domain/nutrition-review";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";

type Metrics = { items: { date: string; value: number }[] };
export const metrics = create<Metrics>()(
  persist<Metrics>(() => ({ items: [] }), {
    name: "rigor-measures-v1",
    storage: createJSONStorage(() => storage),
  }),
);
export function resetMeasures() {
  metrics.setState({ items: [] });
}
export const deviceZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
export function useWeights() {
  const local = metrics((s) => s.items);
  const cache = useQueryClient();
  const key = ["weights"] as const;
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.progress.weights.get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error("Não deu para carregar as medidas.");
      return result.data.items
        .map(({ day, kg }) => ({ date: day, value: kg }))
        .reverse();
    },
  });
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: key }),
      cache.invalidateQueries({ queryKey: ["weekly-review"] }),
    ]);
  };
  const save = useMutation({
    mutationFn: async (kg: number) => {
      const day = localDate(new Date(), deviceZone());
      if (!backendEnabled) {
        metrics.setState((s) => ({
          items: [
            { date: day, value: kg },
            ...s.items.filter((item) => !item.date.startsWith(day)),
          ],
        }));
        return;
      }
      if (
        (await api.v1.progress.weights({ day }).put({ kg, consent: "v1" }))
          .error
      )
        throw new Error("Não deu para registrar a medida.");
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (date: string) => {
      if (!backendEnabled) {
        metrics.setState((s) => ({
          items: s.items.filter((item) => item.date !== date),
        }));
        return;
      }
      if ((await api.v1.progress.weights({ day: date }).delete()).error)
        throw new Error("Não deu para excluir a medida.");
    },
    onSuccess: refresh,
  });
  return {
    items: backendEnabled ? (query.data ?? []) : local,
    query,
    save,
    remove,
  };
}
