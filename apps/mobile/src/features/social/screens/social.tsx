import { achievements } from "@rigor/domain/gamification";
import { router } from "expo-router";
import { Dumbbell, Flame, Lock, Star } from "lucide-react-native";
import { View } from "react-native";
import {
  Card,
  Chip,
  Display,
  Icon,
  Label,
  Ring,
  row,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";
import { useGamification } from "../gamification";
import { Feed } from "./feed";
import { GroupList } from "./groups";

const sections = [
  ["Feed", "/social", "feed"],
  ["Grupos", "/social/grupos", "groups"],
  ["Nível", "/social/nivel", "level"],
] as const;
export function Social({
  kind = "feed",
}: {
  kind?: "feed" | "groups" | "level";
}) {
  const history = workouts((s) => s.history);
  const days = onboarding((s) => s.profile?.days.length ?? 3);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const remote = useGamification(kind === "level", zone, history[0]?.id);
  const pending = workouts((s) => Boolean(s.active?.queue.length));
  const { level, xpInLevel, xpToAdvance, badges, streak } =
    (!pending ? remote.data : undefined) ??
    achievements(kind === "level" ? history : [], days, new Date(), zone);
  return (
    <Screen tab>
      <Display>Social</Display>
      <View style={row}>
        {sections.map(([label, href, id]) => (
          <Chip
            key={label}
            label={label}
            selected={kind === id}
            onPress={() => router.replace(href)}
          />
        ))}
      </View>
      {kind === "level" ? (
        <>
          <Card style={row}>
            <Ring size={88} progress={xpInLevel / xpToAdvance} tone="primary">
              <Display>{level}</Display>
            </Ring>
            <View style={{ flex: 1 }}>
              <Display size={25}>
                Nível {level} ·{" "}
                {level < 5
                  ? "Ferro"
                  : level < 10
                    ? "Bronze"
                    : level < 15
                      ? "Aço"
                      : level < 20
                        ? "Titânio"
                        : "Rigor"}
              </Display>
              <Text size={12} tone="muted">
                {xpInLevel} / {xpToAdvance} XP para o próximo nível
              </Text>
            </View>
          </Card>
          <Card>
            <Label>Como ganhar XP</Label>
            <Text>Treino concluído · +100 XP</Text>
            <Text>Recorde de carga · +50 XP</Text>
            <Text>Semana completa · +200 XP</Text>
          </Card>
          <Text tone="muted">
            Sequência atual: {streak} {streak === 1 ? "semana" : "semanas"}
          </Text>
          <Label>
            Medalhas · {badges.filter((badge) => badge.earned).length} de{" "}
            {badges.length}
          </Label>
          <View style={{ ...row, flexWrap: "wrap", alignItems: "stretch" }}>
            {badges.map((badge) => (
              <Card
                key={badge.label}
                tone={badge.earned ? "dangerSurface" : "surface"}
                style={{ width: "30%", flexGrow: 1, alignItems: "center" }}
              >
                <Icon
                  glyph={
                    !badge.earned
                      ? Lock
                      : badge.kind === "volume"
                        ? Dumbbell
                        : badge.kind === "streak"
                          ? Flame
                          : Star
                  }
                  tone={badge.earned ? "accent" : "muted"}
                />
                <Text
                  size={11}
                  style={{ textAlign: "center" }}
                  accessibilityLabel={`${badge.label}, ${badge.earned ? "conquistada" : "bloqueada"}`}
                >
                  {badge.label}
                </Text>
              </Card>
            ))}
          </View>
        </>
      ) : kind === "groups" ? (
        <GroupList />
      ) : (
        <Feed />
      )}
    </Screen>
  );
}
