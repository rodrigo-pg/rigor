import { Platform } from "react-native";
import { hasPermission } from "./rest-notification";

/**
 * Local notifications for the guided timer's phase changes, so the cues
 * still arrive with the screen locked. iOS doesn't show them while the app
 * is open (no foreground handler), where the beep and vibration take over.
 */
const prefix = "block-cue-";
export type Cue = { at: number; body: string };

export async function cancelBlockCues() {
  if (Platform.OS === "web") return;
  try {
    const notifications = await import("expo-notifications");
    const scheduled = await notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((item) => item.identifier.startsWith(prefix))
        .map((item) =>
          notifications.cancelScheduledNotificationAsync(item.identifier),
        ),
    );
  } catch {
    // Best effort: a stale cue only plays a sound.
  }
}
/** Replaces the scheduled cues (asks for permission the first time). */
export async function scheduleBlockCues(title: string, cues: readonly Cue[]) {
  await cancelBlockCues();
  if (Platform.OS === "web" || !cues.length) return;
  try {
    if (!(await hasPermission(true))) return;
    const notifications = await import("expo-notifications");
    const now = Date.now();
    // iOS keeps at most 64 pending notifications per app.
    for (const [index, cue] of cues.slice(0, 40).entries()) {
      if (cue.at <= now + 1000) continue;
      await notifications.scheduleNotificationAsync({
        identifier: `${prefix}${index}`,
        content: { title, body: cue.body, sound: "default" },
        trigger: {
          type: notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(cue.at),
          channelId: "workout-rest",
        },
      });
    }
  } catch {
    // Without notifications the in-app cues still work.
  }
}
