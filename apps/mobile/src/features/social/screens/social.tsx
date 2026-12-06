import { achievements } from "@rigor/domain/gamification";
import { format } from "@rigor/i18n";
import { router } from "expo-router";
import {
  Dumbbell,
  Flame,
  Lock,
  Star,
  UserRound,
  UserX,
} from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Chip,
  Display,
  fill,
  Icon,
  IconButton,
  Label,
  Ring,
  row,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";
import { useGamification } from "../gamification";
import { Blocks } from "./blocks";
import { Feed } from "./feed";
import { GroupList } from "./groups";
import { SocialProfile } from "./social-profile";

const t = copy.social;
const f = copy.feed;
const sections = [
  [t.sections[0] ?? "Feed", "/social", "feed"],
  [t.sections[1] ?? "", "/social/grupos", "groups"],
  [t.sections[2] ?? "", "/social/nivel", "level"],
] as const;
const badgeName = (badge: { kind: string; value: number }) =>
  badge.kind === "training"
    ? badge.value === 1
      ? t.badgeFirst
      : format(t.badgeWorkouts, { count: badge.value })
    : badge.kind === "streak"
      ? format(t.badgeWeeks, { count: badge.value })
      : format(t.badgeTonnes, { count: badge.value });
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
  const [panel, setPanel] = useState<"profile" | "blocks">();
  const toggle = (next: "profile" | "blocks") =>
    setPanel((current) => (current === next ? undefined : next));
  return (
    <Screen tab>
      <View style={row}>
        <Display style={fill}>{t.title}</Display>
        {backendEnabled && (
          <>
            <IconButton
              icon={UserRound}
              label={panel === "profile" ? f.closeProfile : f.profile}
              onPress={() => toggle("profile")}
            />
            <IconButton
              icon={UserX}
              label={panel === "blocks" ? f.closeBlocks : f.blocked}
              onPress={() => toggle("blocks")}
            />
          </>
        )}
      </View>
      {panel && (
        <Card>
          <Label>{panel === "profile" ? f.profile : f.blocked}</Label>
          {panel === "profile" ? <SocialProfile /> : <Blocks />}
          <Button
            label={panel === "profile" ? f.closeProfile : f.closeBlocks}
            variant="ghost"
            onPress={() => setPanel(undefined)}
          />
        </Card>
      )}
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
                {format(t.level, {
                  level,
                  tier: t.tiers[Math.min(4, Math.floor(level / 5))] ?? "",
                })}
              </Display>
              <Text size={12} tone="muted">
                {format(t.xpToNext, { xp: xpInLevel, total: xpToAdvance })}
              </Text>
            </View>
          </Card>
          <Card>
            <Label>{t.howXp}</Label>
            {t.xpRules.map((rule) => (
              <Text key={rule}>{rule}</Text>
            ))}
          </Card>
          <Text tone="muted">
            {format(t.currentStreak, {
              count: streak,
              unit: streak === 1 ? t.week : t.weeks,
            })}
          </Text>
          <Label>
            {format(t.badges, {
              earned: badges.filter((badge) => badge.earned).length,
              total: badges.length,
            })}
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
                  accessibilityLabel={`${badgeName(badge)}, ${badge.earned ? t.earned : t.locked}`}
                >
                  {badgeName(badge)}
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
