import { useEffect, useState } from "react";
import { Platform } from "react-native";

export async function hasPermission(request = false) {
  if (Platform.OS === "web") return false;
  const notifications = await import("expo-notifications");
  if (Platform.OS === "android") {
    await notifications.setNotificationChannelAsync("workout-rest", {
      name: "Descanso do treino",
      importance: notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await notifications.getPermissionsAsync();
  if (
    current.granted ||
    current.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL
  )
    return true;
  return request && current.canAskAgain
    ? (await notifications.requestPermissionsAsync()).granted
    : false;
}

export function useRestNotification(deadline?: number) {
  const [granted, setGranted] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void hasPermission()
      .then((value) => {
        if (active) setGranted(value);
      })
      .catch(() => {
        if (active) setGranted(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!granted || !deadline || deadline <= Date.now()) return;
    let disposed = false;
    let cancel: (() => Promise<void>) | undefined;
    void import("expo-notifications")
      .then(async (notifications) => {
        if (disposed || deadline <= Date.now()) return;
        const id = await notifications.scheduleNotificationAsync({
          content: {
            title: "Descanso concluído",
            body: "Hora da próxima série.",
            sound: "default",
          },
          trigger: {
            type: notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(deadline),
            channelId: "workout-rest",
          },
        });
        const remove = () =>
          notifications
            .cancelScheduledNotificationAsync(id)
            .catch(() => undefined);
        if (disposed) await remove();
        else cancel = remove;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      void cancel?.();
    };
  }, [deadline, granted]);
  return {
    canEnable: Platform.OS !== "web" && granted === false,
    enable: () =>
      hasPermission(true)
        .then((value) => {
          setGranted(value);
          return value;
        })
        .catch(() => false),
  };
}
