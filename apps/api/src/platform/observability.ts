import * as Sentry from "@sentry/bun";
import { createLogger } from "./logger";

const alerts = createLogger("Alert");
const http = createLogger("HTTP");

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

/** Operational alert: log line plus a Sentry message (no personal data). */
export function reportEvent(
  event: string,
  data: Record<string, string | number | undefined> = {},
) {
  alerts.error(event, undefined, data);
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
  alerts.error(String(data.task ?? "internal_error"), error, data);
  if (enabled) Sentry.captureException(error, { extra: data });
}

/** One line per request: route template, status, latency, error code, ids. */
export function logRequest(entry: {
  requestId?: string;
  method: string;
  route: string;
  status: number;
  ms?: number;
  code?: string;
  userId?: string;
}) {
  const message = `${entry.method} ${entry.route} ${entry.status}${entry.ms === undefined ? "" : ` ${entry.ms}ms`}`;
  const fields = {
    code: entry.code,
    user: entry.userId,
    req: entry.requestId,
  };
  if (entry.status >= 500) http.error(message, undefined, fields);
  else if (entry.status >= 400 || (entry.ms ?? 0) >= 1000)
    http.warn(message, fields);
  else http.log(message, fields);
}
