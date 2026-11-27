import { mealPlan } from "@rigor/domain/meal-plan";
import { nutritionTargets } from "@rigor/domain/nutrition";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";
import { onboarding } from "../onboarding";
import { todayDate, useNutrition } from ".";

import { checklist } from "./checklist";
export function useMealPlan(date = todayDate()) {
  const nutrition = useNutrition(date);
  const person = onboarding((s) => s.profile);
  const local = checklist((s) => s.plans[date]);
  const cache = useQueryClient();
  const key = ["nutrition", "meal-plan", date] as const;
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled && Boolean(nutrition.profile),
    queryFn: async () => {
      const response = await api.v1.nutrition["meal-plans"]({ date }).get();
      if (response.error || !response.data || "error" in response.data)
        throw new Error("Não deu para carregar o cardápio.");
      return response.data.plan;
    },
  });
  const save = useMutation({
    mutationFn: async (input: { training: boolean; variants: number[] }) => {
      if (!backendEnabled) {
        checklist.setState((state) => ({
          plans: { ...state.plans, [date]: input },
        }));
        return;
      }
      const response = await api.v1.nutrition["meal-plans"]({ date }).post(
        input,
      );
      if (response.error) throw new Error();
    },
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["nutrition", "shopping"] }),
      ]);
    },
  });
  const target =
    person && nutrition.profile
      ? nutritionTargets(person, nutrition.profile.mode, nutrition.weeklyOffset)
      : null;
  const saved = backendEnabled
    ? query.data
    : local && target && nutrition.profile
      ? mealPlan(
          nutrition.profile,
          target[local.training ? "training" : "rest"],
          local.training,
          local.variants,
        )
      : null;
  return { nutrition, target, save, saved, query };
}
