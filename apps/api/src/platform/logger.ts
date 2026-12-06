/**
 * Application logger in the style of Nest.js:
 *
 *   [Rigor] 4123  - 05/12/2026, 21:43:01     LOG [HTTP] POST /v1/auth/apple/credential 503 2887ms · AUTH_APPLE_UNAVAILABLE · user 0980708c · req 01a248cc +3ms
 *
 * `LOG_FORMAT=json` switches to one JSON object per line (log aggregators).
 * `LOG_LEVEL` = error | warn | log (default) | debug | verbose.
 * Colors turn on in a terminal or with `LOG_COLORS=true`.
 *
 * Never pass personal data, health data, tokens, request bodies or query
 * strings: only opaque ids (UUIDs), route templates, codes and numbers.
 */
export type LogLevel = "error" | "warn" | "log" | "debug" | "verbose";
export type LogFields = Record<string, string | number | boolean | undefined>;

const order: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  log: 2,
  debug: 3,
  verbose: 4,
};
const isLevel = (value: string | undefined): value is LogLevel =>
  value !== undefined && value in order;

type Settings = {
  format: "pretty" | "json";
  level: LogLevel;
  colors: boolean;
  timeZone: string;
  app: string;
};
const settings: Settings = {
  format: process.env.LOG_FORMAT === "json" ? "json" : "pretty",
  level: isLevel(process.env.LOG_LEVEL) ? process.env.LOG_LEVEL : "log",
  colors:
    process.env.LOG_COLORS === "true" ||
    (process.env.LOG_COLORS !== "false" && Boolean(process.stdout.isTTY)),
  timeZone: process.env.LOG_TIMEZONE ?? "America/Sao_Paulo",
  app: "Rigor",
};
/** Overrides (tests, scripts). Environment variables set the defaults. */
export function configureLogger(next: Partial<Settings>) {
  Object.assign(settings, next);
}

const ansi = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
} as const;
const levelColor: Record<LogLevel, keyof typeof ansi> = {
  error: "red",
  warn: "yellow",
  log: "green",
  debug: "magenta",
  verbose: "cyan",
};
const paint = (color: keyof typeof ansi, text: string) =>
  settings.colors ? `${ansi[color]}${text}${ansi.reset}` : text;

let last = performance.now();
const clock = () =>
  new Date().toLocaleString("pt-BR", {
    timeZone: settings.timeZone,
    hour12: false,
  });
const describe = (fields: LogFields) =>
  Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");

/** Short, safe description of an error: name, message (truncated) and stack. */
export function errorDetails(error: unknown) {
  if (error instanceof Error)
    return {
      error: error.name,
      message: error.message.slice(0, 300),
      stack: error.stack,
    };
  return { error: typeof error, message: String(error).slice(0, 300) };
}

function write(
  level: LogLevel,
  context: string,
  message: string,
  fields: LogFields = {},
  stack?: string,
) {
  if (order[level] > order[settings.level]) return;
  const now = performance.now();
  const elapsed = Math.round(now - last);
  last = now;
  const stream = level === "error" || level === "warn" ? "error" : "log";
  if (settings.format === "json") {
    console[stream](
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        context,
        message,
        ...fields,
        ...(stack ? { stack } : {}),
      }),
    );
    return;
  }
  const extra = describe(fields);
  const line = [
    paint(levelColor[level], `[${settings.app}] ${process.pid}  -`),
    `${clock()}`,
    paint(levelColor[level], level.toUpperCase().padStart(7)),
    paint("yellow", `[${context}]`),
    paint(levelColor[level], message),
    extra ? paint("gray", extra) : "",
    paint("yellow", `+${elapsed}ms`),
  ]
    .filter(Boolean)
    .join(" ");
  console[stream](stack ? `${line}\n${paint("gray", stack)}` : line);
}

export type Logger = ReturnType<typeof createLogger>;
export function createLogger(context: string) {
  return {
    log: (message: string, fields?: LogFields) =>
      write("log", context, message, fields),
    warn: (message: string, fields?: LogFields) =>
      write("warn", context, message, fields),
    debug: (message: string, fields?: LogFields) =>
      write("debug", context, message, fields),
    verbose: (message: string, fields?: LogFields) =>
      write("verbose", context, message, fields),
    error: (message: string, error?: unknown, fields?: LogFields) => {
      if (error === undefined) return write("error", context, message, fields);
      const { stack, ...details } = errorDetails(error);
      write("error", context, message, { ...fields, ...details }, stack);
    },
  };
}
