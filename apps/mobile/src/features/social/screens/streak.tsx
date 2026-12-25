import { achievements } from "@rigor/domain/gamification";
import { format } from "@rigor/i18n";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Shield, X } from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Display,
  fill,
  Icon,
  IconButton,
  Label,
  ListLink,
  Loading,
  row,
  Text,
  useColors,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { deviceZone } from "../../progress/weights";
import { workouts } from "../../workout";
import { useGamification } from "../gamification";

const t = copy.social;

function useStreak() {
  const history = workouts((s) => s.history);
  const planned = onboarding((s) => s.profile?.days.length ?? 3);
  const zone = deviceZone();
  const query = useGamification(true, zone, history[0]?.id);
  return {
    zone,
    query,
    state: backendEnabled
      ? query.data
      : achievements(history, planned, new Date(), zone),
  };
}
export function StreakLink() {
  const { state } = useStreak();
  if (!state?.streak) return null;
  return (
    <ListLink
      glyph={Shield}
      title={format(t.streakTitle, {
        count: state.streak,
        unit: state.streak === 1 ? t.weekInRow : t.weeksInRow,
      })}
      subtitle={state.protection.eligibleWeek ? t.useByNoon : t.viewStreak}
      onPress={() => router.push("/sequencia")}
    />
  );
}
export function Streak() {
  const { state, zone, query } = useStreak();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const cache = useQueryClient();
  const protection = state?.protection;
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/progresso");
  const redeem = useMutation({
    mutationFn: async (week: string) => {
      const response = await api.v1.gamification["streak-freezes"].use.post({
        timeZone: zone,
        week,
      });
      if (response.error || !response.data || !("protection" in response.data))
        throw new Error(t.useFailed);
      cache.setQueriesData({ queryKey: ["gamification", zone] }, response.data);
      await cache.invalidateQueries({ queryKey: ["gamification"] });
    },
  });
  const available = protection?.available ?? 0;
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(0,0,0,0.66)",
      }}
    >
      <View
        accessibilityViewIsModal
        style={{
          maxHeight: "92%",
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingBottom: Math.max(20, insets.bottom),
        }}
      >
        <View
          style={{
            alignSelf: "center",
            backgroundColor: colors.border,
            width: 40,
            height: 4,
            borderRadius: 99,
            marginTop: 10,
          }}
        />
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <View style={row}>
            <View style={fill}>
              <Label tone={protection?.eligibleWeek ? "warning" : "muted"}>
                {protection?.eligibleWeek ? t.atRisk : t.weekly}
              </Label>
            </View>
            <IconButton label={t.close} icon={X} onPress={close} />
          </View>
          {state && protection ? (
            <>
              <View style={row}>
                <Display size={76} tone="accent">
                  {state.streak}
                </Display>
                <Text style={fill}>
                  {state.streak === 1 ? t.weekInRow : t.weeksInRow}.{"\n"}
                  {protection.eligibleWeek
                    ? t.missedLast
                    : protection.remaining > 0
                      ? format(t.remaining, {
                          count: protection.remaining,
                          unit:
                            protection.remaining === 1 ? t.workout : t.workouts,
                        })
                      : t.goalMet}
                </Text>
              </View>
              <View style={row}>
                {[0, 1].map((index) => (
                  <Card
                    key={index}
                    style={{
                      ...fill,
                      height: 72,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon
                      glyph={Shield}
                      tone={index < available ? "ice" : "muted"}
                    />
                  </Card>
                ))}
              </View>
              <Text>
                {available === 1
                  ? t.oneProtection
                  : format(t.protections, { count: available })}{" "}
                {t.protectionRule}
              </Text>
              {redeem.isSuccess && (
                <Text tone="success" accessibilityRole="alert">
                  {t.protectionUsed}
                </Text>
              )}
              {redeem.isError && (
                <Text tone="warning" accessibilityRole="alert">
                  {t.protectionFailed}
                </Text>
              )}
              {!backendEnabled && <Text tone="muted">{t.connectedOnly}</Text>}
              <Button
                label={t.useProtection}
                variant="outline"
                disabled={
                  !backendEnabled ||
                  !protection.eligibleWeek ||
                  redeem.isPending
                }
                onPress={() => {
                  if (protection.eligibleWeek)
                    redeem.mutate(protection.eligibleWeek);
                }}
              />
            </>
          ) : query.isError ? (
            <Button
              label={t.retry}
              variant="outline"
              onPress={() => void query.refetch()}
            />
          ) : (
            <Loading label={t.loadingStreak} />
          )}
          <Button
            label={t.todayWorkout}
            onPress={() => router.replace("/hoje")}
          />
        </ScrollView>
      </View>
    </View>
  );
}
