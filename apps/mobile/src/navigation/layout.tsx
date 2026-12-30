import { palette } from "@rigor/design-tokens";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Redirect, router, Stack, Tabs } from "expo-router";
import { BottomTabBar } from "expo-router/tabs";
import { StatusBar } from "expo-status-bar";
import {
  ChartNoAxesColumn,
  Dumbbell,
  House,
  Salad,
  UserRound,
  Users,
} from "lucide-react-native";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { onboarding, steps } from "../features/onboarding";
import { enablePush, pushDevice } from "../features/profile/push";
import { useWorkoutSync } from "../features/workout";
import { ActiveWorkoutBar } from "../features/workout/screens/controls";
import { features } from "../lib/features";
import { copy } from "../lib/i18n";
import { Icon, Screen, Text, useColors } from "../ui";
import { OfflineBanner } from "../ui/offline";
import { Snackbar } from "../ui/snackbar";

const query = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});
const dark = palette("dark");
const fonts = {
  Inter400: require("@rigor/design-tokens/fonts/inter-latin-400-normal.ttf"),
  Inter500: require("@rigor/design-tokens/fonts/inter-latin-500-normal.ttf"),
  Inter600: require("@rigor/design-tokens/fonts/inter-latin-600-normal.ttf"),
  Barlow600: require("@rigor/design-tokens/fonts/barlow-condensed-latin-600-normal.ttf"),
  Barlow700: require("@rigor/design-tokens/fonts/barlow-condensed-latin-700-normal.ttf"),
};
function Sync() {
  useWorkoutSync();
  useEffect(() => {
    if (Platform.OS === "web") return;
    // Keeps push language and time zone current after an OS change.
    void pushDevice()
      .then((id) => (id ? enablePush({ ask: false }) : false))
      .catch(() => undefined);
    let remove: (() => void) | undefined;
    void import("expo-notifications").then((notifications) => {
      const subscription =
        notifications.addNotificationResponseReceivedListener((response) => {
          const route = response.notification.request.content.data?.route;
          if (typeof route === "string" && /^\/[a-z0-9/?=%_-]*$/i.test(route))
            router.push(route as never);
        });
      remove = () => subscription.remove();
    });
    return () => remove?.();
  }, []);
  return null;
}
export function Root() {
  const [loaded, error] = useFonts(fonts);
  if (!loaded && !error)
    return <View style={{ flex: 1, backgroundColor: dark.background }} />;
  return (
    <QueryClientProvider client={query}>
      <StatusBar style="light" />
      <Sync />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: dark.background },
        }}
      >
        <Stack.Screen name="(modals)" options={{ presentation: "modal" }} />
        <Stack.Screen
          name="sequencia"
          options={{
            presentation: "transparentModal",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
      </Stack>
      <Snackbar />
      <OfflineBanner />
    </QueryClientProvider>
  );
}
export function Entry() {
  const { ready, program, preview, started, step, pendingSubscription } =
    onboarding();
  if (!ready)
    return (
      <Screen>
        <Text tone="muted">Abrindo a Rigor…</Text>
      </Screen>
    );
  // Paid in onboarding but has no account yet: finish signing up first.
  if (program && pendingSubscription) return <Redirect href="/conta" />;
  if (program && preview) return <Redirect href="/hoje" />;
  if (program) return <Redirect href="/plano" />;
  if (started)
    return (
      <Redirect
        href={
          step >= steps.length ? "/gerando" : `/${steps[step] ?? "objetivo"}`
        }
      />
    );
  return <Redirect href="/bem-vindo" />;
}
export function TabStack() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.background },
      }}
    />
  );
}
/** Social sections (feed, groups, level) switch in place, without a push. */
export function SocialStack() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      {["index", "grupos", "nivel"].map((name) => (
        <Stack.Screen key={name} name={name} options={{ animation: "none" }} />
      ))}
    </Stack>
  );
}
const tabs = [
  ["hoje", copy.tabs.today, House],
  ["treinos", copy.tabs.workouts, Dumbbell],
  ["alimentacao", copy.tabs.nutrition, Salad],
  ["progresso", copy.tabs.progress, ChartNoAxesColumn],
  ["social", copy.tabs.social, Users],
  ["perfil", copy.tabs.profile, UserRound],
] as const;
export function TabLayout() {
  const c = useColors();
  const ready = onboarding((s) => s.ready);
  const canEnter = onboarding((s) => Boolean(s.program && s.preview));
  if (!ready) return null;
  if (!canEnter) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Tabs
        tabBar={(props) => (
          <>
            <ActiveWorkoutBar />
            <BottomTabBar {...props} />
          </>
        )}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.muted,
          tabBarLabelStyle: { fontSize: 10 },
          tabBarStyle: {
            backgroundColor: c.background,
            borderTopColor: c.border,
          },
          sceneStyle: { backgroundColor: c.background },
        }}
      >
        {tabs.map(([name, title, glyph]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              // Hidden tabs keep their routes but leave the tab bar.
              href: name === "social" && !features.social ? null : undefined,
              title,
              tabBarIcon: ({ focused }) => (
                <Icon
                  glyph={glyph}
                  size={21}
                  tone={focused ? "accent" : "muted"}
                />
              ),
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}
