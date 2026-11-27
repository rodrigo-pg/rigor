import { palette } from "@rigor/design-tokens";
import { ptBR } from "@rigor/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Redirect, router, Stack, Tabs, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ChartNoAxesColumn,
  Dumbbell,
  House,
  UserRound,
  Users,
} from "lucide-react-native";
import { View } from "react-native";
import { onboarding, steps } from "../features/onboarding";
import { useWorkoutSync, workouts } from "../features/workout";
import { Button, Icon, Screen, Text, useColors } from "../ui";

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
      </Stack>
    </QueryClientProvider>
  );
}
export function Entry() {
  const { ready, program, preview, started, step } = onboarding();
  if (!ready)
    return (
      <Screen>
        <Text tone="muted">Abrindo a Rigor…</Text>
      </Screen>
    );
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
const tabs = [
  ["hoje", ptBR.tabs.today, House],
  ["treinos", ptBR.tabs.workouts, Dumbbell],
  ["progresso", ptBR.tabs.progress, ChartNoAxesColumn],
  ["social", ptBR.tabs.social, Users],
  ["perfil", ptBR.tabs.profile, UserRound],
] as const;
export function TabLayout() {
  const c = useColors();
  const active = workouts((s) => s.active);
  const ready = onboarding((s) => s.ready);
  const canEnter = onboarding((s) => Boolean(s.program && s.preview));
  const pathname = usePathname();
  if (!ready) return null;
  if (!canEnter) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.muted,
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
      {active &&
        !active.session.completedAt &&
        !active.session.abandonedAt &&
        pathname !== "/hoje" && (
          <View style={{ position: "absolute", bottom: 94, right: 12 }}>
            <Button
              label="Voltar ao treino"
              onPress={() => router.push(`/treino/${active.session.id}`)}
            />
          </View>
        )}
    </View>
  );
}
