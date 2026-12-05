import { exercises, kg } from "@rigor/domain";
import { monthKey } from "@rigor/domain/recap";
import { exerciseName, format } from "@rigor/i18n";
import { router } from "expo-router";
import { Camera, ChartNoAxesColumn, Heart, Ruler } from "lucide-react-native";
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
      <Card>
        <ListLink
          glyph={ChartNoAxesColumn}
          title={t.strength}
          subtitle={t.strengthHint}
          onPress={() => router.push("/progresso/forca")}
        />
        <ListLink
          glyph={Heart}
          title={t.readiness}
          subtitle={t.readinessHint}
          onPress={() => router.push("/progresso/prontidao")}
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
export function Readiness() {
  return (
    <Screen header={<Header back={() => router.back()}>{t.readiness}</Header>}>
      <Display>{t.readiness}</Display>
      <Card>
        <Text tone="muted">{t.readinessBody}</Text>
      </Card>
    </Screen>
  );
}
