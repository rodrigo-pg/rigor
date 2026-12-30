import { format } from "@rigor/i18n";
import { router } from "expo-router";
import { Pill, Plus } from "lucide-react-native";
import { useId } from "react";
import { Animated, Pressable, View } from "react-native";
import Svg, { ClipPath, Defs, Path, Rect } from "react-native-svg";
import { haptic } from "../../../lib/haptics";
import { copy, locale } from "../../../lib/i18n";
import {
  Icon,
  Label,
  PillButton,
  Text,
  useAnimatedProgress,
  useColors,
} from "../../../ui";
import { useSupplements } from "../supplements";
import { useWater, WaterConsentRequired } from "../water";

const w = copy.water;
const s = copy.supplements;
const liters = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  .format;
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const BOTTLE =
  "M14 2h12v7l4 5c3 3 5 6 5 10v33a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V24c0-4 2-7 5-10l4-5z";

/** Water bottle that fills with the day's progress. */
export function Bottle({
  progress,
  height = 72,
}: {
  progress: number;
  height?: number;
}) {
  const c = useColors();
  const id = useId().replace(/:/g, "");
  const level = Math.max(0, Math.min(1, progress));
  // Water rises from the bottom (y 64) to the shoulder (y 8).
  const top = useAnimatedProgress(level).interpolate({
    inputRange: [0, 1],
    outputRange: [64, 8],
  });
  return (
    <Svg width={(height * 40) / 64} height={height} viewBox="0 0 40 64">
      <Defs>
        <ClipPath id={`bottle-${id}`}>
          <Path d={BOTTLE} />
        </ClipPath>
      </Defs>
      <AnimatedRect
        x={0}
        y={top}
        width={40}
        height={64}
        fill={level >= 1 ? c.success : c.ice}
        clipPath={`url(#bottle-${id})`}
      />
      <Path d={BOTTLE} fill="none" stroke={c.border} strokeWidth={2} />
    </Svg>
  );
}
function Tile({
  children,
  onPress,
  label,
  action,
}: {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
  /** Inner button as a VoiceOver action (the tile is one element). */
  action?: { label: string; run: () => void };
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={
        action ? [{ name: "add", label: action.label }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "add") action?.run();
      }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexBasis: 0,
        minHeight: 132,
        padding: 14,
        gap: 8,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}
/**
 * Home: water (a bottle that fills, +250 ml right there) and the day's
 * supplements (one capsule per item, green when taken).
 */
export function DailyTiles() {
  const water = useWater();
  const supplements = useSupplements();
  const c = useColors();
  const done = supplements.items.filter((item) => item.taken).length;
  const openDiet = () => router.push("/alimentacao");
  const addGlass = () => {
    const before = water.totalMl;
    water.add.mutate(250, {
      onSuccess: () =>
        before < water.target && before + 250 >= water.target
          ? haptic.success()
          : haptic.tap(),
      // First water log needs the health-data consent on the Dieta tab.
      onError: (cause) => {
        if (cause instanceof WaterConsentRequired) openDiet();
      },
    });
  };
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Tile
        onPress={openDiet}
        label={format(w.line, {
          done: liters(water.totalMl / 1000),
          target: liters(water.target / 1000),
        })}
        action={{ label: w.glass, run: addGlass }}
      >
        <Label>{w.title}</Label>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
          <Bottle progress={water.target ? water.totalMl / water.target : 0} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text size={22} weight="semibold">
              {liters(water.totalMl / 1000)} L
            </Text>
            <Text size={12} tone="muted">
              {format(w.ofTarget, { target: liters(water.target / 1000) })}
            </Text>
          </View>
        </View>
        <PillButton
          label="250 ml"
          icon={Plus}
          tone="text"
          accessibilityLabel={w.glass}
          onPress={addGlass}
        />
      </Tile>
      <Tile
        onPress={() =>
          supplements.items.length
            ? openDiet()
            : router.push("/nutricao/suplementos/novo")
        }
        label={
          supplements.items.length
            ? format(s.line, { done, total: supplements.items.length })
            : s.add
        }
      >
        <Label>{s.title}</Label>
        {supplements.items.length ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {supplements.items.slice(0, 8).map((item) => (
                <View
                  key={item.id}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: item.taken ? c.success : c.raised,
                  }}
                >
                  <Icon
                    glyph={Pill}
                    size={15}
                    tone={item.taken ? "onPrimary" : "muted"}
                  />
                </View>
              ))}
            </View>
            <Text size={22} weight="semibold">
              {done}
              <Text size={14} tone="muted">
                {` / ${supplements.items.length}`}
              </Text>
            </Text>
            <Text size={12} tone="muted">
              {s.takenToday}
            </Text>
          </>
        ) : (
          <>
            <Icon glyph={Pill} tone="muted" size={28} />
            <Text size={13} tone="muted">
              {s.empty}
            </Text>
          </>
        )}
      </Tile>
    </View>
  );
}
