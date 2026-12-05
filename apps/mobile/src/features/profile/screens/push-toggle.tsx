import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { copy } from "../../../lib/i18n";
import { Button, Card, Label, Text } from "../../../ui";
import { disablePush, enablePush, pushDevice } from "../push";

const s = copy.settings;

export function PushToggle() {
  const [enabled, setEnabled] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void pushDevice().then((id) => setEnabled(Boolean(id)));
  }, []);
  if (Platform.OS === "web") return null;
  const toggle = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        const granted = await enablePush();
        setEnabled(granted);
        if (!granted) setMessage(s.remindersDenied);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : s.remindersFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Label>{s.reminders}</Label>
      <Text size={12} tone="muted">
        {s.remindersHint}
      </Text>
      <Button
        variant="outline"
        label={enabled ? s.remindersOff : s.remindersOn}
        disabled={busy || enabled === undefined}
        onPress={() => void toggle()}
      />
      {!!message && (
        <Text tone="warning" accessibilityRole="alert">
          {message}
        </Text>
      )}
    </Card>
  );
}
