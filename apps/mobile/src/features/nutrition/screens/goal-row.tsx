import type { Color } from "@rigor/design-tokens";
import { Animated, View } from "react-native";
import { Text, useAnimatedProgress, useColors } from "../../../ui";

/**
 * One goal line of the "Alimentação de hoje" card: label, "done unit / target"
 * and a colored bar. Macros, water and supplements share it.
 */
export function GoalRow({
  label,
  done,
  target,
  unit,
  progress,
  tone,
  compact = false,
}: {
  label: string;
  done: string;
  target: string;
  unit: string;
  progress: number;
  tone: Color;
  compact?: boolean;
}) {
  const c = useColors();
  const animated = useAnimatedProgress(progress);
  const size = compact ? 12 : 13;
  return (
    <View
      style={{ gap: 5 }}
      accessible
      accessibilityLabel={`${label}: ${done} / ${target} ${unit}`}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text size={size} tone="muted">
          {label}
        </Text>
        <Text size={size} tone="muted">
          <Text size={size} weight="semibold">
            {done}
            {unit ? ` ${unit}` : ""}
          </Text>{" "}
          / {target}
        </Text>
      </View>
      <View
        style={{
          height: compact ? 5 : 6,
          borderRadius: 3,
          backgroundColor: c.border,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: "100%",
            width: animated.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
            borderRadius: 3,
            backgroundColor: c[tone],
          }}
        />
      </View>
    </View>
  );
}
