import { router } from "expo-router";
import { Pause, Play, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { copy } from "../../../lib/i18n";
import { Button, Card, Icon, row, Text, useColors } from "../../../ui";
import { cancelWorkout, inProgress, togglePause, workouts } from "../store";

const d = copy.today;

/** Inline confirmation before cancelling the workout in progress. */
function ConfirmCancel({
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
      <View style={row}>
        <Button
          label={d.keepGoing}
          variant="outline"
          style={{ flex: 1 }}
          onPress={onKeep}
        />
        <Button
          label={d.cancel}
          variant="danger"
          style={{ flex: 1 }}
          onPress={() => {
            cancelWorkout();
            onCancelled();
          }}
        />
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

/** Pause and cancel controls shown on the set screen. */
export function SessionControls({ paused }: { paused: boolean }) {
  const [confirm, setConfirm] = useState(false);
  if (confirm)
    return (
      <ConfirmCancel
        onKeep={() => setConfirm(false)}
        onCancelled={() => router.replace("/hoje")}
      />
    );
  return (
    <View style={row}>
      <Button
        label={paused ? d.unpauseShort : d.pauseShort}
        icon={paused ? Play : Pause}
        variant="outline"
        style={{ flex: 1 }}
        onPress={() => togglePause()}
      />
      <Button
        label={d.cancelShort}
        icon={X}
        variant="outline"
        style={{ flex: 1 }}
        onPress={() => setConfirm(true)}
      />
    </View>
  );
}
