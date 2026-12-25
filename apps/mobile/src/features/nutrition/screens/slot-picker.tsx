import { slots } from "@rigor/domain/nutrition";
import { View } from "react-native";
import { Chip, row } from "../../../ui";
import { mealSlotLabel } from "../presentation";

/** Meal type picker as a 3 × 2 grid, so no option sits alone on a line. */
export function SlotPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (slot: string) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      {[slots.slice(0, 3), slots.slice(3)].map((line) => (
        <View key={line.join()} style={{ ...row, gap: 8 }}>
          {line.map((item) => (
            <View key={item} style={{ flex: 1, flexBasis: 0 }}>
              <Chip
                label={mealSlotLabel(item)}
                selected={value === item}
                onPress={() => onChange(item)}
              />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
