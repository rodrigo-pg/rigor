import { mealPlan, shoppingList } from "@rigor/domain/meal-plan";
import { nutritionTargets } from "@rigor/domain/nutrition";
import { offsetDate } from "@rigor/domain/nutrition-review";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";
import { onboarding } from "../onboarding";
import { useNutrition } from ".";
import { checklist } from "./checklist";

export const mondayOf = (date: string) =>
  offsetDate(date, -((new Date(date).getUTCDay() + 6) % 7));
export function useShopping(week: string) {
  const end = offsetDate(week, 6);
  const { profile, weeklyOffset } = useNutrition();
  const person = onboarding((s) => s.profile);
  const plans = checklist((s) => s.plans);
  const checks = checklist((s) => s.picked[`week:${week}`]);
  const target =
    !backendEnabled && person && profile
      ? nutritionTargets(person, profile.mode, weeklyOffset)
      : null;
  const local =
    target && profile
      ? Object.entries(plans)
          .filter(([day]) => day >= week && day <= end)
          .map(([, plan]) =>
            mealPlan(
              profile,
              target[plan.training ? "training" : "rest"],
              plan.training,
              plan.variants,
            ),
          )
      : [];
  const key = ["nutrition", "shopping", week] as const;
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.nutrition["shopping-lists"]({ week }).get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error("Lista indisponível.");
      return result.data;
    },
  });
  const mark = useMutation({
    mutationFn: async ({
      food,
      checked,
    }: {
      food: string;
      checked: boolean;
    }) => {
      if (!backendEnabled) {
        checklist.setState((s) => {
          const id = `week:${week}`;
          const set = new Set(s.picked[id]);
          if (checked) set.add(food);
          else set.delete(food);
          return { picked: { ...s.picked, [id]: [...set] } };
        });
        return;
      }
      if (
        (
          await api.v1.nutrition["shopping-lists"]({ week }).patch({
            food,
            checked,
          })
        ).error
      )
        throw new Error("Não deu para atualizar a lista.");
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  return {
    end,
    query,
    mark,
    days: backendEnabled ? (query.data?.days ?? 0) : local.length,
    items: backendEnabled
      ? (query.data?.items ?? [])
      : shoppingList(local).map((item) => ({
          ...item,
          checked: checks?.includes(item.id) ?? false,
        })),
  };
}
