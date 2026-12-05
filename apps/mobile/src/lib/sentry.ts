import * as Sentry from "@sentry/react-native";
import type { ReactNode } from "react";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Crash and performance reporting; inactive when no DSN is configured. */
export const sentryEnabled = Boolean(dsn);
if (dsn)
  Sentry.init({
    dsn,
    // Health data must never reach Sentry: no PII, no request bodies, no
    // breadcrumbs from console or network payloads.
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    beforeBreadcrumb: (crumb) =>
      crumb.category === "console" ||
      crumb.category === "fetch" ||
      crumb.category === "xhr"
        ? null
        : crumb,
    beforeSend: (event) => {
      delete event.request;
      if (event.user)
        event.user = event.user.id ? { id: event.user.id } : undefined;
      return event;
    },
  });

/** Only the opaque account id is attached; never e-mail or name. */
export function identifyForErrors(userId?: string) {
  if (dsn) Sentry.setUser(userId ? { id: userId } : null);
}
export function withErrorReporting(component: () => ReactNode) {
  return dsn ? Sentry.wrap(component) : component;
}
