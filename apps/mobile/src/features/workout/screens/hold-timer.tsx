import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { Play, Square } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { copy } from "../../../lib/i18n";
import { Button, Display } from "../../../ui";

const e = copy.series;

/**
 * Countdown for a timed hold (plank…). At zero it beeps, vibrates and fills
 * the seconds; stopping early fills the seconds actually held.
 */
export function HoldTimer({
  target,
  onDone,
}: {
  target: number;
  onDone: (seconds: number) => void;
}) {
  const [startedAt, setStartedAt] = useState<number>();
  const [now, setNow] = useState(Date.now());
  const beep = useAudioPlayer(require("../../../../assets/beep.wav"));
  const done = useRef(onDone);
  done.current = onDone;
  const held = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [startedAt]);
  useEffect(() => {
    if (!startedAt || held < target) return;
    setStartedAt(undefined);
    done.current(target);
    if (Platform.OS !== "web")
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    try {
      beep.seekTo(0);
      beep.play();
    } catch {
      // Sound is optional; the vibration already went out.
    }
  }, [held, startedAt, target, beep]);
  return (
    <View style={{ alignItems: "center", gap: 10 }}>
      <Display size={56} accessibilityLiveRegion="polite">
        {`${Math.max(0, target - held)} s`}
      </Display>
      {startedAt ? (
        <Button
          label={e.timerStop}
          icon={Square}
          variant="outline"
          onPress={() => {
            setStartedAt(undefined);
            onDone(Math.max(1, held));
          }}
        />
      ) : (
        <Button
          label={e.timerStart}
          icon={Play}
          variant="outline"
          onPress={() => {
            setNow(Date.now());
            setStartedAt(Date.now());
          }}
        />
      )}
    </View>
  );
}
