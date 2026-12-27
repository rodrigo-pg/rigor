import { exercises, kg } from "@rigor/domain";
import { weeklyActivity } from "@rigor/domain/hybrid";
import { monthKey } from "@rigor/domain/recap";
import { strengthTrend, trackedExercises } from "@rigor/domain/records";
import { exerciseName, format } from "@rigor/i18n";
import { router } from "expo-router";
import {
  Camera,
  ChartNoAxesColumn,
  Plus,
  Ruler,
  Sparkles,
} from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Bars,
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Label,
  LineChart,
  ListLink,
  Loading,
  NumberWithUnit,
  PillButton,
  ProgressBar,
  row,
  Screen,
  StackedBars,
  Text,
  useColors,
} from "../../../ui";
import { decimal, onboarding } from "../../onboarding";
import { useGyms } from "../../profile/gyms";
import { StreakLink } from "../../social/screens/streak";
import { useActivities, workouts } from "../../workout";
import { useProgressOverview } from "../api/overview";
import { useTrainingRecords } from "../api/records";

import { deviceZone, useWeights } from "../weights";

export { resetMeasures } from "../weights";

const t = copy.progress;
const initial = "initial";
const monthLabel = (date: Date) => {
  const name = date.toLocaleDateString(locale, { month: "long" });
  return name.charAt(0).toUpperCase() + name.slice(1);
};
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });
const nameOf = (id: string) => {
  const exercise = exercises.find((item) => item.id === id);
  return exercise ? exerciseName(locale, exercise) : id;
};
function StrengthChart() {
  const history = workouts((s) => s.history);
  const tracked = trackedExercises(history);
  const [selected, select] = useState<string>();
  const current =
    selected && tracked.includes(selected) ? selected : tracked[0];
  const points = current ? strengthTrend(history, current) : [];
  const last = points.at(-1);
  return (
    <Card>
      <Label>{t.strengthChart}</Label>
      {current && last ? (
        <>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {tracked.map((id) => (
              <Chip
                key={id}
                label={nameOf(id)}
                selected={id === current}
                onPress={() => select(id)}
              />
            ))}
          </View>
          <NumberWithUnit value={kg(last.value)} unit="kg" />
          <LineChart
            label={`${t.strengthChart} · ${nameOf(current)}`}
            unit="kg"
            points={points.map((point) => ({
              label: shortDate(point.date),
              value: point.value,
            }))}
          />
        </>
      ) : (
        <Text tone="muted">{t.strengthEmpty}</Text>
      )}
    </Card>
  );
}
/** Weekly cardio minutes (bars) and mobility sessions, for hybrid plans. */
function ActivityCard() {
  const history = workouts((s) => s.history);
  // Select the stored value; a fresh `[]` fallback inside the selector makes
  // zustand re-render forever (React #185) when the routine has no modalities.
  const modalities = onboarding((s) => s.profile?.modalities) ?? [];
  const { items: activities } = useActivities();
  const weeks = weeklyActivity(history, 6, new Date(), activities);
  const current = weeks.at(-1);
  const colors = useColors();
  // 80/20 over the period shown (Seiler 2010).
  const total = weeks.reduce((sum, week) => sum + week.cardioMinutes, 0);
  const hard = weeks.reduce((sum, week) => sum + week.intervalMinutes, 0);
  const easyShare = total ? Math.round(((total - hard) / total) * 100) : null;
  const any = weeks.some(
    (week) => week.cardioMinutes > 0 || week.mobilitySessions > 0,
  );
  if (
    !any &&
    !modalities.includes("cardio") &&
    !modalities.includes("mobility")
  )
    return null;
  return (
    <Card>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Label>{t.activityTitle}</Label>
        <PillButton
          label={copy.activities.short}
          icon={Plus}
          onPress={() => router.push("/atividade")}
        />
      </View>
      <Text size={12} tone="muted">
        {t.weeksAgo}
      </Text>
      {any && current ? (
        <>
          <StackedBars
            bars={weeks.map((week) => [
              week.cardioMinutes - week.intervalMinutes,
              week.intervalMinutes,
            ])}
            tones={["ice", "primary"]}
            label={(index) => {
              const week = weeks[index];
              return week
                ? format(t.weekBar, {
                    easy: week.cardioMinutes - week.intervalMinutes,
                    intervals: week.intervalMinutes,
                  })
                : "";
            }}
          />
          <View style={{ ...row, gap: 14 }}>
            {(
              [
                ["ice", t.easyLegend],
                ["primary", t.intervalLegend],
              ] as const
            ).map(([tone, legend]) => (
              <View key={tone} style={{ ...row, gap: 6 }}>
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: colors[tone],
                  }}
                />
                <Text size={12} tone="muted">
                  {legend}
                </Text>
              </View>
            ))}
          </View>
          <Text weight="semibold">
            {format(t.cardioWeek, { minutes: current.cardioMinutes })}
            {current.distanceKm > 0
              ? ` · ${format(t.distanceWeek, { km: kg(current.distanceKm) })}`
              : ""}
          </Text>
          {easyShare !== null && (
            <Text size={13} tone={easyShare >= 75 ? "success" : "warning"}>
              {format(t.easyShare, { percent: easyShare })}
            </Text>
          )}
          <ProgressBar
            progress={current.cardioMinutes / 150}
            tone={current.cardioMinutes >= 150 ? "success" : "primary"}
          />
          <Text size={12} tone="muted">
            {t.cardioGoal}
          </Text>
          <Text size={13}>
            {format(t.mobilityWeek, { count: current.mobilitySessions })}
          </Text>
        </>
      ) : (
        <Text tone="muted">{t.activityEmpty}</Text>
      )}
    </Card>
  );
}
function WeightChart() {
  const { items } = useWeights();
  const points = items
    .slice(0, 12)
    .reverse()
    .map((item) => ({
      label: shortDate(`${item.date.slice(0, 10)}T12:00:00Z`),
      value: item.value,
    }));
  const last = points.at(-1);
  return (
    <Card>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Label>{t.weightChart}</Label>
        <PillButton
          label={t.logWeight}
          icon={Plus}
          onPress={() => router.push("/progresso/medidas")}
        />
      </View>
      {last && points.length > 1 ? (
        <>
          <NumberWithUnit value={kg(last.value)} unit="kg" />
          <LineChart
            label={t.weightChart}
            unit="kg"
            tone="ice"
            points={points}
          />
        </>
      ) : (
        <Text tone="muted">{t.weightEmpty}</Text>
      )}
    </Card>
  );
}
export function Progress() {
  const history = workouts((s) => s.history);
  const { items } = useWeights();
  const weight = onboarding((s) => s.profile?.weightKg);
  const overview = useProgressOverview();
  // Monthly recap: current month when connected, else the last workout's.
  const recapDate =
    backendEnabled || history[0]?.completedAt
      ? new Date(
          backendEnabled ? Date.now() : (history[0]?.completedAt ?? Date.now()),
        )
      : undefined;
  return (
    <Screen tab>
      <View style={row}>
        <Display style={fill}>{t.title}</Display>
        {recapDate && (
          <PillButton
            label={monthLabel(recapDate)}
            accessibilityLabel={`${t.recap} · ${monthLabel(recapDate)}`}
            icon={Sparkles}
            onPress={() =>
              router.push({
                pathname: "/retrospectiva/[mes]",
                params: { mes: monthKey(recapDate, deviceZone()) },
              })
            }
          />
        )}
      </View>
      <StreakLink />
      <Card>
        <View
          style={{ ...row, flexWrap: "wrap", justifyContent: "space-between" }}
        >
          <Label>{t.muscles}</Label>
          <Text size={12} tone="muted">
            {t.setsGoal}
          </Text>
        </View>
        {overview.query.isError ? (
          <Button
            label={t.retry}
            variant="outline"
            onPress={() => void overview.query.refetch()}
          />
        ) : overview.query.isLoading ? (
          <Loading label={t.loading} />
        ) : overview.data?.muscles.length ? (
          <View style={{ ...row, flexWrap: "wrap", rowGap: 14, columnGap: 18 }}>
            {overview.data.muscles.map(({ name, done, goal }) => {
              const met = goal > 0 && done >= goal;
              return (
                <View
                  key={name}
                  accessible
                  accessibilityLabel={`${name}: ${done}/${goal || "—"}`}
                  style={{ width: "45%", flexGrow: 1, gap: 6 }}
                >
                  <View style={{ ...row, justifyContent: "space-between" }}>
                    <Text size={13} weight="semibold">
                      {name}
                    </Text>
                    <Text size={12} tone={met ? "success" : "muted"}>
                      <Text
                        size={12}
                        weight="semibold"
                        tone={met ? "success" : "text"}
                      >
                        {done}
                      </Text>
                      /{goal || "—"}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={goal > 0 ? done / goal : 0}
                    tone={met ? "success" : "ice"}
                    height={8}
                  />
                </View>
              );
            })}
          </View>
        ) : (
          <Text tone="muted">{t.empty}</Text>
        )}
        {overview.data && (
          <Text tone="muted" size={12}>
            {format(t.totals, {
              workouts: overview.data.workouts,
              kg: kg(overview.data.volumeKg),
            })}
          </Text>
        )}
      </Card>
      <StrengthChart />
      <ActivityCard />
      <WeightChart />
      <Card>
        <ListLink
          glyph={ChartNoAxesColumn}
          title={t.strength}
          subtitle={t.strengthHint}
          onPress={() => router.push("/progresso/forca")}
        />
        <ListLink
          glyph={Ruler}
          title={t.measures}
          subtitle={
            items[0] || weight
              ? `${kg(items[0]?.value ?? weight ?? 0)} kg`
              : t.noMeasures
          }
          onPress={() => router.push("/progresso/medidas")}
        />
        <ListLink
          glyph={Camera}
          title={t.photos}
          subtitle={t.photosHint}
          onPress={() => router.push("/progresso/fotos")}
        />
      </Card>
    </Screen>
  );
}
export function Measures() {
  const [entry, set] = useState("");
  const [error, show] = useState(false);
  const { items, query, save: register, remove } = useWeights();
  const [consent, setConsent] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string>();
  const start = onboarding((s) => s.profile?.weightKg);
  const values = items.length
    ? items
    : start
      ? [{ date: initial, value: start }]
      : [];
  const save = () => {
    const value = decimal(entry);
    if (!(value >= 25 && value <= 400)) {
      show(true);
      return;
    }
    if (backendEnabled && !consent) return;
    show(false);
    register.mutate(value, { onSuccess: () => set("") });
  };
  return (
    <Screen header={<Header back={() => router.back()}>{t.measures}</Header>}>
      <Label>{t.bodyWeight}</Label>
      {values[0] && <NumberWithUnit value={kg(values[0].value)} unit="kg" />}
      {values.length > 1 && (
        <Card>
          <Bars
            values={values
              .slice(0, 12)
              .reverse()
              .map((item) => item.value)}
          />
        </Card>
      )}
      <Field
        label={t.logWeight}
        unit="kg"
        keyboardType="decimal-pad"
        value={entry}
        onChangeText={set}
      />
      {error && <Text tone="warning">{t.weightRange}</Text>}
      {backendEnabled && (
        <>
          <Text tone="muted">{t.weightUse}</Text>
          <Button
            label={consent ? t.consented : t.consent}
            variant="outline"
            disabled={consent}
            onPress={() => setConsent(true)}
          />
        </>
      )}
      <Button
        label={t.save}
        disabled={register.isPending || (backendEnabled && !consent)}
        onPress={save}
      />
      {(query.isError || register.isError || remove.isError) && (
        <Text tone="warning" accessibilityRole="alert">
          {t.syncFailed}
        </Text>
      )}
      <Label>{t.history}</Label>
      {values.map((item) => (
        <View style={row} key={item.date}>
          <Text style={fill}>
            {item.date === initial
              ? t.initialWeight
              : new Date(
                  `${item.date.slice(0, 10)}T12:00:00Z`,
                ).toLocaleDateString(locale, { timeZone: "UTC" })}
          </Text>
          <Text tone="muted">{kg(item.value)} kg</Text>
          {item.date !== initial && (
            <Button
              label={pendingDelete === item.date ? t.confirm : t.remove}
              variant="ghost"
              disabled={remove.isPending}
              onPress={() => {
                if (pendingDelete === item.date)
                  remove.mutate(item.date, {
                    onSuccess: () => setPendingDelete(undefined),
                  });
                else setPendingDelete(item.date);
              }}
            />
          )}
        </View>
      ))}
    </Screen>
  );
}
export function Strength() {
  const [gymId, setGymId] = useState<string>();
  const gyms = useGyms();
  const { items, query } = useTrainingRecords(gymId);
  const records = items.filter((item) => item.metric === "heaviest");
  return (
    <Screen
      header={<Header back={() => router.back()}>{t.strengthTitle}</Header>}
    >
      <Display>{t.strength}</Display>
      <Text tone="muted">{t.strengthUnavailable}</Text>
      {/* The filter only helps with more than one gym. */}
      {gyms.items.length > 1 && (
        <View style={{ ...row, flexWrap: "wrap" }}>
          <Chip
            label={t.allGyms}
            selected={!gymId}
            onPress={() => setGymId(undefined)}
          />
          {gyms.items.map((gym) => (
            <Chip
              key={gym.id}
              label={gym.name}
              selected={gym.id === gymId}
              onPress={() => setGymId(gym.id)}
            />
          ))}
        </View>
      )}
      {query.isError ? (
        <Button
          variant="outline"
          label={t.retryRecords}
          onPress={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <Loading label={t.loadingRecords} />
      ) : records.length ? (
        <Card>
          {records.map(({ exerciseId, value }) => (
            <View style={row} key={exerciseId}>
              <Text style={fill}>
                {(() => {
                  const exercise = exercises.find(
                    (item) => item.id === exerciseId,
                  );
                  return exercise ? exerciseName(locale, exercise) : exerciseId;
                })()}
              </Text>
              <Text>{kg(value)} kg</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Text tone="muted">{t.noLoads}</Text>
      )}
    </Screen>
  );
}
