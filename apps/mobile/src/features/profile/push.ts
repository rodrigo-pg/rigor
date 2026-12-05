import Constants from "expo-constants";
import { Platform } from "react-native";
import { api } from "../../lib/api";
import { locale } from "../../lib/i18n";
import { storage } from "../../lib/storage";

const key = "rigor-push-device";

/**
 * Asks for permission and registers this device for reminders. Returns false
 * if the person declined. With `ask: false` it only refreshes an existing
 * registration (time zone and language) without prompting.
 */
export async function enablePush({ ask = true } = {}) {
  if (Platform.OS === "web") return false;
  const notifications = await import("expo-notifications");
  const current = await notifications.getPermissionsAsync();
  const granted =
    current.granted ||
    (ask &&
      current.canAskAgain &&
      (await notifications.requestPermissionsAsync()).granted);
  if (!granted) return false;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== "string")
    throw new Error("Projeto EAS não configurado.");
  const { data: token } = await notifications.getExpoPushTokenAsync({
    projectId,
  });
  const result = await api.v1.me.devices.post({
    token,
    platform: Platform.OS === "ios" ? "ios" : "android",
    appVersion: Constants.expoConfig?.version ?? "0",
    timeZone:
      Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
    locale,
  });
  if (result.error || !result.data || !("id" in result.data))
    throw new Error("Não deu para ativar as notificações.");
  await storage.setItem(key, result.data.id);
  return true;
}
export async function pushDevice() {
  return storage.getItem(key);
}
/** Best effort before sign-out; the server also drops tokens Expo reports as unregistered. */
export async function disablePush() {
  const id = await storage.getItem(key);
  if (!id) return;
  await api.v1.me
    .devices({ id })
    .delete()
    .catch(() => undefined);
  await storage.removeItem(key);
}
