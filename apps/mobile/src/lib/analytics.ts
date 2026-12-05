import PostHog from "posthog-react-native";
import { storage } from "./storage";

/** Product events from docs/11-qualidade-seguranca-lgpd.md. */
export type ProductEvent =
  | "onboarding_step_completed"
  | "program_generated"
  | "account_created"
  | "workout_started"
  | "set_logged"
  | "workout_completed"
  | "paywall_viewed"
  | "purchase_completed"
  | "meal_photo_analyzed"
  | "form_analysis_completed"
  | "share_created"
  | "invite_accepted";
/**
 * Properties are restricted to small enums/counters by type: never loads,
 * weights, calories, injuries, photos or free text (health data under LGPD).
 */
type Properties = Record<string, string | number | boolean>;

const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
const optOutKey = "rigor-analytics-opt-out";
const stored = storage.getItem(optOutKey);
const client = key
  ? new PostHog(key, {
      host,
      customStorage: storage,
      captureAppLifecycleEvents: false,
      persistence: "file",
      // Native storage is synchronous: a stored opt-out applies before any event.
      defaultOptIn:
        typeof stored === "string" ? stored !== "true" : stored === null,
    })
  : undefined;
// Web storage is asynchronous: start opted out and opt in once confirmed.
if (client && stored instanceof Promise)
  void stored.then((value) => (value === "true" ? undefined : client.optIn()));

export const analyticsAvailable = Boolean(client);

export function track(event: ProductEvent, properties?: Properties) {
  client?.capture(event, properties);
}
/** Opaque account id only; no e-mail, name or traits. */
export function identifyAnalytics(userId?: string) {
  if (!client) return;
  if (userId) client.identify(userId);
  else client.reset();
}
export async function analyticsEnabled() {
  return (await storage.getItem(optOutKey)) !== "true";
}
export async function setAnalyticsEnabled(enabled: boolean) {
  if (enabled) {
    await storage.removeItem(optOutKey);
    await client?.optIn();
  } else {
    await storage.setItem(optOutKey, "true");
    await client?.optOut();
  }
}
