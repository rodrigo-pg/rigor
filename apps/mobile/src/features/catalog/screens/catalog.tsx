import { e1rm, exercises, kg } from "@rigor/domain";
import { muscleGroups, searchExercises } from "@rigor/domain/catalog";
import {
  exerciseName,
  exerciseStep,
  format,
  muscleName,
  planName,
} from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { Dumbbell, Play, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { features } from "../../../lib/features";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  Header,
  Label,
  ListLink,
  NumberWithUnit,
  Placeholder,
  row,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";
import { CreatorPlanList } from "../creator";

const t = copy.catalog;
const all = "all";

export function Library() {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>(all);
  const [only, setOnly] = useState(false);
  const profile = onboarding((s) => s.profile);
  const result = searchExercises(
    {
      q: query,
      muscle: muscle === all ? undefined : muscle,
      limit: exercises.length,
    },
    only ? profile : undefined,
    locale === "pt-BR"
      ? undefined
      : (exercise) => exerciseName(locale, exercise),
  ).items;
  return (
    <Screen tab>
      <Display>{t.title}</Display>
      {features.creatorPlans && (
        <View style={row}>
          <Chip
            label={t.exercises}
            selected
            onPress={() => router.replace("/treinos")}
          />
          <Chip
            label={t.plans}
            selected={false}
            onPress={() => router.push("/treinos/planos")}
          />
        </View>
      )}
      <Field
        label={t.search}
        placeholder={t.searchExample}
        value={query}
        onChangeText={setQuery}
      />
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {[all, ...muscleGroups].map((name) => (
          <Chip
            key={name}
            label={name === all ? t.all : muscleName(locale, name)}
            selected={muscle === name}
            onPress={() => setMuscle(name)}
          />
        ))}
      </View>
      {profile && (
        <View style={{ ...row, alignSelf: "flex-start" }}>
          <Chip
            label={t.myGym}
            selected={only}
            onPress={() => setOnly(!only)}
          />
        </View>
      )}
      <View>
        {result.length ? (
          result.map((ex) => (
            <ListLink
              key={ex.id}
              glyph={Play}
              title={exerciseName(locale, ex)}
              subtitle={`${muscleName(locale, ex.muscle)} · ${ex.loadKind === "body" ? t.loadKinds.body : ex.loadKind === "bar" ? t.loadKinds.bar : ex.loadKind === "stack" ? t.loadKinds.stack : t.loadKinds.dumbbell}`}
              onPress={() => router.push(`/treinos/exercicio/${ex.id}`)}
            />
          ))
        ) : (
          <Text tone="muted">{t.empty}</Text>
        )}
      </View>
    </Screen>
  );
}
export function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = exercises.find((item) => item.id === id);
  const [tab, setTab] = useState<"form" | "history" | "variations">("form");
  const history = workouts((s) => s.history);
  const entries = history.flatMap((session) =>
    session.entries.filter((entry) => entry.exerciseId === id),
  );
  return (
    <Screen
      header={
        <Header back={() => router.back()} backLabel={copy.groups.back} />
      }
    >
      {ex ? (
        <>
          <Placeholder label={t.noVideo} height={206} />
          <Display>{exerciseName(locale, ex)}</Display>
          <Text tone="muted">{muscleName(locale, ex.muscle)}</Text>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {(["form", "history", "variations"] as const).map((key, i) => (
              <Chip
                key={key}
                label={t.tabs[i] ?? key}
                selected={key === tab}
                onPress={() => setTab(key)}
              />
            ))}
          </View>
          {tab === "form" ? (
            <>
              {ex.steps.map((step, i) => (
                <View key={step} style={row}>
                  <Display size={25} tone="accent">
                    {i + 1}
                  </Display>
                  <Text style={{ flex: 1 }}>{exerciseStep(locale, step)}</Text>
                </View>
              ))}
              <Card tone="iceSurface" style={row}>
                <Sparkles size={18} />
                <Text>{t.noAnalysis}</Text>
              </Card>
            </>
          ) : tab === "variations" ? (
            exercises
              .filter((x) => x.id !== id && x.pattern === ex.pattern)
              .map((x) => (
                <ListLink
                  key={x.id}
                  title={exerciseName(locale, x)}
                  onPress={() => router.push(`/treinos/exercicio/${x.id}`)}
                />
              ))
          ) : entries.length ? (
            <NumberWithUnit
              value={kg(
                Math.max(
                  ...entries.map((entry) => e1rm(entry.loadKg, entry.reps)),
                ),
              )}
              unit={t.estimated}
            />
          ) : (
            <Text tone="muted">{t.noSets}</Text>
          )}
        </>
      ) : (
        <Text tone="muted">{t.notFound}</Text>
      )}
    </Screen>
  );
}
export function Plans() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  return (
    <Screen tab>
      <Display>{t.title}</Display>
      <View style={row}>
        <Chip
          label={t.exercises}
          selected={false}
          onPress={() => router.replace("/treinos")}
        />
        <Chip
          label={t.plans}
          selected
          onPress={() => router.replace("/treinos/planos")}
        />
      </View>
      <Label>{t.recommended}</Label>
      {program ? (
        <Card>
          <Label tone="success">{t.currentPlan}</Label>
          <Display size={28}>{planName(locale, program.name)}</Display>
          <Text tone="muted">
            {format(t.planSummary, {
              days: program.days.length,
              minutes: profile?.durationMin ?? "–",
              weeks: program.weeks,
            })}
          </Text>
          <ListLink
            glyph={Dumbbell}
            title={t.viewWorkout}
            onPress={() => router.push("/hoje")}
          />
        </Card>
      ) : (
        <Button label={t.buildPlan} onPress={() => router.push("/objetivo")} />
      )}
      <Label>{t.creators}</Label>
      <CreatorPlanList />
    </Screen>
  );
}
