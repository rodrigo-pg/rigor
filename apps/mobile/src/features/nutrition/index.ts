import type { MealLog, NutritionProfile } from "@rigor/domain/nutrition";
import type { WeeklyReview } from "@rigor/domain/nutrition-review";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { copy } from "../../lib/i18n";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";
import { showToast } from "../../ui/snackbar";
import { checklist } from "./checklist";

type Local = {
  profile: NutritionProfile | null;
  days: Record<string, MealLog[]>;
  weeklyOffset: number;
  decisions: Record<string, WeeklyReview>;
};
export const nutritionLocal = create<Local>()(
  persist<Local>(
    () => ({ profile: null, days: {}, weeklyOffset: 0, decisions: {} }),
    {
      name: "rigor-nutrition-v1",
      storage: createJSONStorage(() => storage),
    },
  ),
);
export function resetNutrition() {
  nutritionLocal.setState({
    profile: null,
    days: {},
    weeklyOffset: 0,
    decisions: {},
  });
  checklist.setState({ plans: {}, picked: {} });
}
export function todayDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
const key = ["nutrition"] as const;
export function useNutrition(date = todayDate()) {
  const local = nutritionLocal;
  const draft = local((s) => s.profile);
  const days = local((s) => s.days);
  const localOffset = local((s) => s.weeklyOffset);
  const cache = useQueryClient();
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const query = useQuery({
    queryKey: [...key, date, zone],
    enabled: backendEnabled,
    queryFn: async () => {
      const res = await api.v1.nutrition
        .days({ date })
        .get({ query: { zone } });
      if (res.error || !res.data || "error" in res.data)
        throw new Error("Não deu para carregar a alimentação.");
      return res.data;
    },
  });
  const update = useMutation({
    mutationFn: async (profile: NutritionProfile) => {
      if (!backendEnabled) {
        local.setState((s) => ({
          profile,
          weeklyOffset: s.profile?.mode === profile.mode ? s.weeklyOffset : 0,
        }));
        return;
      }
      const res = await api.v1.nutrition.profile.post({
        ...profile,
        consent: "v1",
      });
      if (res.error) throw new Error("Não deu para salvar suas preferências.");
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const add = useMutation({
    mutationFn: async (meal: Omit<MealLog, "id">) => {
      if (!backendEnabled) {
        local.setState((s) => ({
          days: {
            ...s.days,
            [date]: [...(s.days[date] ?? []), { ...meal, id: randomUUID() }],
          },
        }));
        return;
      }
      const res = await api.v1.nutrition["meal-logs"].post({ ...meal, date });
      if (res.error) throw new Error("Não deu para registrar a refeição.");
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!backendEnabled) {
        local.setState((s) => ({
          days: {
            ...s.days,
            [date]: (s.days[date] ?? []).filter((meal) => meal.id !== id),
          },
        }));
        return;
      }
      const res = await api.v1.nutrition["meal-logs"]({ id }).delete();
      if (res.error) throw new Error("Não deu para remover a refeição.");
    },
    // Gone from the list at once; a server error brings it back with a toast.
    onMutate: async (id) => {
      if (!backendEnabled) return;
      const day = [...key, date, zone];
      await cache.cancelQueries({ queryKey: day });
      const previous = cache.getQueryData<typeof query.data>(day);
      if (previous)
        cache.setQueryData(day, {
          ...previous,
          items: previous.items.filter((meal) => meal.id !== id),
        });
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous)
        cache.setQueryData([...key, date, zone], context.previous);
      showToast(copy.foodDiary.removeFailed);
    },
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  const disable = useMutation({
    mutationFn: async () => {
      if (!backendEnabled) {
        resetNutrition();
        return;
      }
      const result = await api.v1.nutrition.profile.delete();
      if (result.error) throw new Error("Não deu para apagar o diário.");
    },
    onSuccess: async () => {
      checklist.setState({ plans: {}, picked: {} });
      await cache.invalidateQueries({ queryKey: key });
    },
  });
  return {
    query,
    update,
    add,
    remove,
    disable,
    profile: backendEnabled ? query.data?.profile : draft,
    weeklyOffset: backendEnabled
      ? (query.data?.weeklyOffset ?? 0)
      : localOffset,
    meals: backendEnabled ? (query.data?.items ?? []) : (days[date] ?? []),
    workoutCompleted: backendEnabled && (query.data?.workoutCompleted ?? false),
  };
}
