import { gymEquipment, makeProgram, plateSizes } from "@rigor/domain";
import type { Equipment, GymPreset } from "@rigor/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";
import { onboarding } from "../onboarding";
export type GymData = {
  name: string;
  preset: GymPreset;
  equipment: Equipment[];
  plates: number[];
};
export type GymItem = GymData & { id: string; active: boolean };
export const defaultGym = (name: string, preset: GymPreset): GymData => ({
  name,
  preset,
  equipment: gymEquipment[preset],
  plates: preset === "full" ? plateSizes : [],
});
export const localGyms = create<{ items: GymItem[] }>()(
  persist<{ items: GymItem[] }>(() => ({ items: [] }), {
    name: "rigor-gyms-v1",
    storage: createJSONStorage(() => storage),
  }),
);
const key = ["gyms"] as const;
export function useGyms() {
  const profile = onboarding((s) => s.profile);
  const local = localGyms((s) => s.items);
  const cache = useQueryClient();
  const fallback = profile
    ? [
        {
          id: "initial",
          active: true,
          name: profile.gymName,
          preset: profile.preset,
          equipment: profile.equipment,
          plates: profile.plates,
        },
      ]
    : [];
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.gyms.get();
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      return result.data.items;
    },
  });
  const action = useMutation({
    mutationFn: async (
      input:
        | { type: "save"; id?: string; data: GymData }
        | { type: "activate" | "delete"; id: string },
    ) => {
      if (backendEnabled) {
        const result =
          input.type === "save"
            ? input.id
              ? await api.v1.gyms({ id: input.id }).patch(input.data)
              : await api.v1.gyms.post(input.data)
            : input.type === "activate"
              ? await api.v1.gyms({ id: input.id }).activate.post()
              : await api.v1.gyms({ id: input.id }).delete();
        if (result.error) throw new Error("Não deu para salvar a academia.");
        const plan = await api.v1.program.get();
        if (
          !plan.error &&
          plan.data &&
          "program" in plan.data &&
          plan.data.program
        )
          onboarding
            .getState()
            .finish(plan.data.program, plan.data.program.profile);
        return;
      }
      const items = localGyms.getState().items.length
        ? localGyms.getState().items
        : fallback;
      const next =
        input.type === "save"
          ? input.id
            ? items.map((item) =>
                item.id === input.id ? { ...item, ...input.data } : item,
              )
            : [
                ...items,
                { ...input.data, id: randomUUID(), active: !items.length },
              ]
          : input.type === "activate"
            ? items.map((item) => ({ ...item, active: item.id === input.id }))
            : items.filter((item) => item.id !== input.id || item.active);
      const active = next.find((item) => item.active);
      if (active && profile) {
        const changed = {
          ...profile,
          gymName: active.name,
          preset: active.preset,
          equipment: active.equipment,
          plates: active.plates,
        };
        onboarding.getState().finish(makeProgram(changed), changed);
      }
      localGyms.setState({ items: next });
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  return {
    items: backendEnabled
      ? (query.data ?? [])
      : local.length
        ? local
        : fallback,
    query,
    action,
  };
}
