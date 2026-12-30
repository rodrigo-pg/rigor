import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const safe = (run: () => Promise<void>) => {
  if (Platform.OS === "web") return;
  void run().catch(() => undefined);
};
/**
 * One vocabulary of vibrations for the whole app:
 * - tap: a choice or toggle (check, chip, +250 ml);
 * - step: something logged (a set, a meal);
 * - success: a goal reached (workout done, water goal, all supplements, rest over);
 * - celebrate: a record.
 */
export const haptic = {
  tap: () => safe(() => Haptics.selectionAsync()),
  step: () =>
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () =>
    safe(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  celebrate: () =>
    safe(async () => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await new Promise((resolve) => setTimeout(resolve, 180));
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }),
};
