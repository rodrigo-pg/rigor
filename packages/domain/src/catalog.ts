import type { Equipment, OnboardingInput } from "@rigor/shared-types";
import { canUse, exercises } from "./index";

const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function searchExercises(
  query: {
    q?: string;
    muscle?: string;
    equipment?: Equipment;
    cursor?: number;
    limit?: number;
  },
  profile?: Pick<OnboardingInput, "equipment" | "injuries">,
  localizedName?: (item: (typeof exercises)[number]) => string,
) {
  const terms = normalize(query.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const muscle = normalize(query.muscle ?? "");
  const items = exercises.filter((item) => {
    if (muscle && normalize(item.muscle) !== muscle) return false;
    if (query.equipment && !item.equipment.includes(query.equipment))
      return false;
    if (profile && !canUse(item, profile)) return false;
    if (!terms.length) return true;
    const original = normalize(item.name);
    const localized = localizedName ? normalize(localizedName(item)) : "";
    return (
      terms.every((term) => original.includes(term)) ||
      terms.every((term) => localized.includes(term))
    );
  });
  const cursor = Math.floor(query.cursor ?? 0);
  const limit = Math.floor(query.limit ?? 30);
  return {
    items: items.slice(cursor, cursor + limit),
    nextCursor: cursor + limit < items.length ? String(cursor + limit) : null,
  };
}
export const muscleGroups = [
  ...new Set(exercises.map((item) => item.muscle)),
].sort((a, b) => a.localeCompare(b, "pt-BR"));
