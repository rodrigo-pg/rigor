import { slots } from "@rigor/domain/nutrition";
import { copy } from "../../../lib/i18n";
import { SelectField } from "../../../ui";
import { mealSlotLabel } from "../presentation";

/** Meal type as a select field (bottom sheet), not a grid of chips. */
export function SlotPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (slot: string) => void;
}) {
  return (
    <SelectField
      label={copy.foodDiary.mealType}
      value={value}
      options={slots.map((item) => ({
        value: item,
        label: mealSlotLabel(item),
      }))}
      onChange={onChange}
    />
  );
}
