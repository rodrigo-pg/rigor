import { router } from "expo-router";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { copy } from "../../../lib/i18n";
import { storage } from "../../../lib/storage";
import {
  Button,
  Card,
  Display,
  Header,
  Screen,
  Text,
  Toggle,
} from "../../../ui";

type Focus = { releaseOnRest: boolean; autoStart: boolean };
export const focusSettings = create<Focus>()(
  persist<Focus>(() => ({ releaseOnRest: true, autoStart: true }), {
    name: "rigor-focus-v1",
    storage: createJSONStorage(() => storage),
  }),
);
/** App blocking needs Apple's Family Controls entitlement (or Android usage access); off until a native module ships. */
export const focusAvailable =
  process.env.EXPO_PUBLIC_FOCUS_MODE === "true" && Platform.OS !== "web";

const c = copy.focus;

export function FocusMode() {
  const settings = focusSettings();
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/hoje");
  return (
    <Screen
      header={<Header back={back}>{c.title}</Header>}
      footer={
        <Button label={c.activate} disabled={!focusAvailable} onPress={back} />
      }
    >
      <Display>{c.headline}</Display>
      <Text tone="muted">{c.intro}</Text>
      {!focusAvailable && (
        <Card tone="iceSurface">
          <Text>{c.unavailable}</Text>
        </Card>
      )}
      <Card>
        <Text tone="muted" size={13}>
          {c.privacy}
        </Text>
      </Card>
      <Toggle
        label={c.releaseOnRest}
        value={settings.releaseOnRest}
        onChange={(releaseOnRest) => focusSettings.setState({ releaseOnRest })}
      />
      <Text size={12} tone="muted">
        {c.releaseHint}
      </Text>
      <Toggle
        label={c.autoStart}
        value={settings.autoStart}
        onChange={(autoStart) => focusSettings.setState({ autoStart })}
      />
      <Text size={12} tone="muted">
        {c.autoHint}
      </Text>
      <Text size={12} tone="muted">
        {c.screenTime}
      </Text>
    </Screen>
  );
}
