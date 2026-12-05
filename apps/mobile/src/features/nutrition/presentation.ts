import type { slots } from "@rigor/domain/nutrition";
import { copy, locale } from "../../lib/i18n";

const slotLabels: Record<(typeof slots)[number], string> = copy.foodDiary.slots;
export function mealSlotLabel(slot: string): string {
  return Object.hasOwn(slotLabels, slot)
    ? slotLabels[slot as keyof typeof slotLabels]
    : slot;
}

export const nutritionNumber = new Intl.NumberFormat(locale, {
  maximumFractionDigits: 1,
}).format;
