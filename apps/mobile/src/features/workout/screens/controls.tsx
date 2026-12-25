import { router } from "expo-router";
import { Pause, Play, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { copy } from "../../../lib/i18n";
import { Button, Card, Icon, row, Text, useColors } from "../../../ui";
import { cancelWorkout, inProgress, togglePause, workouts } from "../store";

const d = copy.today;

/** Inline confirmation before cancelling the workout in progress. */
export function ConfirmCancel({
  onKeep,
  onCancelled,
}: {
  onKeep: () => void;
  onCancelled: () => void;
}) {
  return (
    <Card style={{ gap: 10 }}>
      <Text weight="semibold" accessibilityRole="alert">
        {d.cancelTitle}
      </Text>
      <Text size={13} tone="muted">
        {d.cancelHint}
      </Text>
      {/* Each button sits in an equal-width cell; labels kept short so
          neither one grows past its half. */}
      <View style={{ ...row, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button label={d.keepGoing} variant="outline" onPress={onKeep} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={d.cancelShort}
            variant="danger"
            onPress={() => {
              cancelWorkout();
              onCancelled();
            }}
          />
        </View>
      </View>
    </Card>
  );
}

/** Square secondary action that sits next to the main workout button. */
function SideAction({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: typeof X;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 56,
        height: 56,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={glyph} />
    </Pressable>
  );
}

/**
 * "Back to workout" bar shown above the tab bar on every tab while a workout
 * is in progress, with cancel next to it.
 */
export function ActiveWorkoutBar() {
  const active = workouts((s) => s.active);
  const [confirm, setConfirm] = useState(false);
  const c = useColors();
  if (!active || !inProgress(active)) return null;
  return (
    <View
      style={{
        paddingHorizontal: 20,
        paddingVertical: 10,
        gap: 8,
        backgroundColor: c.background,
        borderTopWidth: 1,
        borderColor: c.border,
      }}
    >
      {confirm ? (
        <ConfirmCancel
          onKeep={() => setConfirm(false)}
          onCancelled={() => setConfirm(false)}
        />
      ) : (
        <View style={row}>
          <Button
            label={active.pausedAt ? d.paused : d.resume}
            icon={active.pausedAt ? Pause : Play}
            style={{ flex: 1 }}
            onPress={() => router.push(`/treino/${active.session.id}`)}
          />
          <SideAction
            label={d.cancel}
            glyph={X}
            onPress={() => setConfirm(true)}
          />
        </View>
      )}
    </View>
  );
}

/** Workout clock in the set screen header; tapping it pauses or resumes. */
export function ClockPill({
  seconds,
  paused,
}: {
  seconds: number;
  paused: boolean;
}) {
  const c = useColors();
  const minutes = Math.floor(seconds / 60);
  const time = `${minutes < 10 ? "0" : ""}${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${paused ? d.unpause : d.pause}, ${time}`}
      onPress={() => togglePause()}
      hitSlop={8}
      style={({ pressed }) => ({
        ...row,
        gap: 6,
        alignSelf: "center",
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: paused ? c.dangerSurface : c.raised,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon
        glyph={paused ? Play : Pause}
        size={14}
        tone={paused ? "accent" : "muted"}
      />
      <Text weight="semibold" tone={paused ? "accent" : "text"}>
        {time}
      </Text>
    </Pressable>
  );
}

/** Secondary action under the exercise name; three share one row. */
export function Pill({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: typeof X;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexBasis: 0,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        minHeight: 58,
        paddingHorizontal: 6,
        paddingVertical: 8,
        borderRadius: 14,
        backgroundColor: c.raised,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={glyph} size={18} />
      <Text size={12} weight="semibold" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
