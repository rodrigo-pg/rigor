import type { ErrorBoundaryProps } from "expo-router";
import { router } from "expo-router";
import { useEffect } from "react";
import { copy } from "../lib/i18n";
import { reportFailure } from "../lib/sentry";
import { Button, Display, Screen, Text } from "../ui";

/**
 * Route error boundary: a screen that throws shows this instead of closing
 * the app, and the error goes to Sentry.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportFailure("screen_crash", error);
  }, [error]);
  return (
    <Screen
      bodyStyle={{ justifyContent: "center", gap: 16 }}
      footer={
        <>
          <Button label={copy.retry} onPress={() => void retry()} />
          <Button
            label={copy.crash.home}
            variant="ghost"
            onPress={() => router.replace("/hoje")}
          />
        </>
      }
    >
      <Display>{copy.crash.title}</Display>
      <Text tone="muted">{copy.crash.body}</Text>
    </Screen>
  );
}
