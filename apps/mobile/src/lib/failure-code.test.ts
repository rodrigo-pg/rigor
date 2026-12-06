import { expect, mock, test } from "bun:test";

mock.module("@sentry/react-native", () => ({
  init: () => undefined,
  setUser: () => undefined,
  wrap: (component: unknown) => component,
  captureException: () => undefined,
}));
const { failureCode } = await import("./sentry");

test("failure codes are short provider codes, statuses or names", () => {
  expect(failureCode({ code: "provider_disabled", status: 400 })).toBe(
    "provider_disabled",
  );
  expect(failureCode({ status: 503 })).toBe("503");
  const error = new Error("ignored message with pessoa@example.com");
  error.name = "api_503_AUTH_APPLE_UNAVAILABLE";
  expect(failureCode(error)).toBe("api_503_AUTH_APPLE_UNAVAILABLE");
  expect(failureCode("text")).toBe("unknown");
  expect(failureCode({ code: "x".repeat(80) })).toHaveLength(40);
});
