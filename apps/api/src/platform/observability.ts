import * as Sentry from "@sentry/bun";

let enabled = false;
/** Sentry for API and worker; a no-op without SENTRY_DSN. */
export function initErrorReporting(
  dsn: string | undefined,
  service: "api" | "worker",
  environment: string,
) {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment,
    serverName: service,
    // Request bodies and headers may hold health data or tokens; beforeSend drops them.
    tracesSampleRate: 0,
    beforeSend: (event) => {
      delete event.request;
      delete event.user;
      return event;
    },
  });
  enabled = true;
}

/** Structured log line plus a Sentry message for operational alerts (no personal data). */
export function reportEvent(
  event: string,
  data: Record<string, string | number | undefined> = {},
) {
  console.error(JSON.stringify({ event, ...data }));
  if (enabled)
    Sentry.captureMessage(event, {
      level: "error",
      tags: { event },
      extra: data,
    });
}

export function reportError(
  error: unknown,
  data: Record<string, string | number | undefined> = {},
) {
  console.error(JSON.stringify({ event: "internal_error", ...data }));
  if (enabled) Sentry.captureException(error, { extra: data });
}

/** Access log line; fields are opaque ids, route templates and numbers only. */
export function logRequest(entry: {
  requestId?: string;
  method: string;
  route: string;
  status: number;
  ms?: number;
  code?: string;
}) {
  const line = JSON.stringify({ event: "request", ...entry });
  if (entry.status >= 500) console.error(line);
  else console.log(line);
}
