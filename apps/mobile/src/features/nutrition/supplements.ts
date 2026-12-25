import type { Supplement } from "@rigor/domain/supplements";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";
import { todayDate } from ".";

type Local = { items: Supplement[]; taken: Record<string, string[]> };
/** Supplements in the local preview (no account). */
export const supplementsLocal = create<Local>()(
  persist<Local>(() => ({ items: [], taken: {} }), {
    name: "rigor-supplements-v1",
    storage: createJSONStorage(() => storage),
  }),
);
export function resetSupplements() {
  supplementsLocal.setState({ items: [], taken: {} });
}
/** Raised when the API needs the health_data consent before saving. */
export class SupplementConsentRequired extends Error {}
export type SupplementItem = Supplement & { taken: boolean };

export function useSupplements(date = todayDate()) {
  const cache = useQueryClient();
  const key = ["supplements", date] as const;
  const local = supplementsLocal();
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.nutrition.supplements.days({ date }).get();
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      return result.data.items as SupplementItem[];
    },
  });
  const items: SupplementItem[] = backendEnabled
    ? (query.data ?? [])
    : local.items.map((item) => ({
        ...item,
        taken: (local.taken[date] ?? []).includes(item.id),
      }));
  const refresh = () => cache.invalidateQueries({ queryKey: ["supplements"] });
  const add = useMutation({
    mutationFn: async (item: Supplement) => {
      if (!backendEnabled) {
        supplementsLocal.setState((s) => ({ items: [...s.items, item] }));
        return;
      }
      const result = await api.v1.nutrition.supplements.post({
        ...item,
        date,
      });
      if (result.status === 403) throw new SupplementConsentRequired();
      if (result.error) throw new Error();
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!backendEnabled) {
        supplementsLocal.setState((s) => ({
          items: s.items.filter((item) => item.id !== id),
        }));
        return;
      }
      const result = await api.v1.nutrition.supplements.items({ id }).delete();
      if (result.error) throw new Error();
    },
    onSuccess: refresh,
  });
  const toggle = useMutation({
    mutationFn: async ({ id, taken }: { id: string; taken: boolean }) => {
      if (!backendEnabled) {
        supplementsLocal.setState((s) => {
          const day = s.taken[date] ?? [];
          return {
            taken: {
              ...s.taken,
              [date]: taken
                ? [...new Set([...day, id])]
                : day.filter((entry) => entry !== id),
            },
          };
        });
        return;
      }
      const result = await api.v1.nutrition.supplements
        .items({ id })
        .days({ date })
        .put({ taken });
      if (result.error) throw new Error();
    },
    onSuccess: refresh,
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
  return { items, query, add, remove, toggle, allow };
}
