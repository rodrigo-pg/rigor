import { exercises, kg } from "@rigor/domain";
import { monthKey } from "@rigor/domain/recap";
import { strengthTrend, trackedExercises } from "@rigor/domain/records";
import { exerciseName, format } from "@rigor/i18n";
import { router } from "expo-router";
import { Camera, ChartNoAxesColumn, Ruler } from "lucide-react-native";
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
  NumberWithUnit,
  Ring,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal, onboarding } from "../../onboarding";
import { useGyms } from "../../profile/gyms";
import { StreakLink } from "../../social/screens/streak";
import { workouts } from "../../workout";
import { useProgressOverview } from "../api/overview";
import { useTrainingRecords } from "../api/records";

import { deviceZone, useWeights } from "../weights";

export { resetMeasures } from "../weights";

const t = copy.progress;
const initial = "initial";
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
        <Button
          label={t.logWeight}
          variant="ghost"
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
  return (
    <Screen tab>
      <Display>{t.title}</Display>
      <StreakLink />
      {(backendEnabled || history[0]?.completedAt) && (
        <ListLink
          title={t.recap}
          subtitle={backendEnabled ? t.recapMonth : t.recapLast}
          onPress={() => {
            const date = new Date(
              backendEnabled
                ? Date.now()
                : (history[0]?.completedAt ?? Date.now()),
            );
            const mes = monthKey(date, deviceZone());
            router.push({ pathname: "/retrospectiva/[mes]", params: { mes } });
          }}
        />
      )}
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
          <Text tone="muted">{t.loading}</Text>
        ) : overview.data?.muscles.length ? (
          <View
            style={{
              ...row,
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            {overview.data.muscles.map(({ name, done, goal }) => (
              <View
                key={name}
                style={{ width: 59, alignItems: "center", gap: 5 }}
              >
                <Ring
                  size={50}
                  tone={goal > 0 && done >= goal ? "success" : "ice"}
                  progress={goal > 0 ? Math.min(1, done / goal) : 0}
                >
                  <Text size={10}>
                    {done}/{goal || "—"}
                  </Text>
                </Ring>
                <Text tone="muted" size={11} style={{ textAlign: "center" }}>
                  {name}
                </Text>
              </View>
            ))}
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
      {query.isError ? (
        <Button
          variant="outline"
          label={t.retryRecords}
          onPress={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <Text tone="muted">{t.loadingRecords}</Text>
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
