import { nutritionTargets, sumMeals } from "@rigor/domain/nutrition";
import {
  latestReviewWeek,
  offsetDate,
  type WeeklyReview,
  weeklyReview,
} from "@rigor/domain/nutrition-review";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";
import { onboarding } from "../onboarding";
import { deviceZone, metrics } from "../progress/weights";
import { nutritionLocal, useNutrition } from ".";

export function useWeeklyReview() {
  const zone = deviceZone();
  const user = onboarding((s) => s.profile);
  const { profile, days, decisions, weeklyOffset } = nutritionLocal();
  const weights = metrics((s) => s.items);
  const key = ["weekly-review", zone] as const;
  const cache = useQueryClient();
  const week = latestReviewWeek(new Date(), zone);
  const targets =
    user && profile && nutritionTargets(user, profile, weeklyOffset);
  const lower =
    user && profile && nutritionTargets(user, profile, weeklyOffset - 100);
  const localReview = (): WeeklyReview | null => {
    if (!user || !profile || !targets) return null;
    if (decisions?.[week]) return decisions[week];
    const trainingDays = Array.from({ length: 14 }, (_, i) =>
      offsetDate(week, i - 7),
    ).filter((day) => user.days.includes(new Date(day).getUTCDay() || 7));
    const result = weeklyReview({
      week,
      weights: weights
        .slice()
        .reverse()
        .map(({ date, value }) => ({ day: date.slice(0, 10), kg: value })),
      intake: Object.fromEntries(
        Object.entries(days).map(([day, meals]) => [day, sumMeals(meals)]),
      ),
      targets,
      trainingDays,
      mode: profile.mode,
      pace: profile.pace,
      weightKg: user.weightKg,
      allowLower:
        weeklyOffset > -400 &&
        lower?.rest.kcal === targets.rest.kcal - 100 &&
        lower.training.kcal === targets.training.kcal - 100,
    });
    return {
      ...result,
      ...(result.change > 0 && weeklyOffset >= 400
        ? { change: 0, proposedKcal: result.currentKcal }
        : {}),
      accepted: null,
    };
  };
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.nutrition["weekly-reviews"].latest.get({
        query: { zone },
      });
      if (result.error || !result.data || "error" in result.data)
        throw new Error("Revisão indisponível.");
      // No review yet (first week): the API omits it; show the empty state.
      return "review" in result.data ? (result.data.review ?? null) : null;
    },
  });
  const review = backendEnabled ? query.data : localReview();
  const save = useMutation({
    mutationFn: async ({
      id,
      decision,
      expectedChange,
    }: {
      id: string;
      decision: "apply" | "keep";
      expectedChange: number;
    }) => {
      if (!backendEnabled) {
        if (
          !review ||
          review.id !== id ||
          review.accepted ||
          expectedChange !== review.change
        )
          throw new Error("Revisão desatualizada.");
        nutritionLocal.setState((state) => ({
          decisions: {
            ...state.decisions,
            [id]: { ...review, accepted: decision },
          },
          weeklyOffset:
            state.weeklyOffset + (decision === "apply" ? review.change : 0),
        }));
        return;
      }
      const result = await api.v1.nutrition["weekly-reviews"]({
        id,
      }).accept.post({ decision, zone, expectedChange });
      if (result.error) throw new Error("A decisão não foi salva.");
    },
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["nutrition"] }),
      ]);
    },
  });
  const nutrition = useNutrition();
  return {
    review,
    query,
    save,
    hasProfile: Boolean(backendEnabled ? nutrition.profile : profile),
  };
}
