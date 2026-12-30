import { exercises, isTimed, kg } from "@rigor/domain";
import { muscleGroups, searchExercises } from "@rigor/domain/catalog";
import { exerciseProgress } from "@rigor/domain/exercise-progress";
import { mobilityLibrary } from "@rigor/domain/mobility";
import { strengthTrend } from "@rigor/domain/records";
import {
  exerciseName,
  exerciseStep,
  format,
  muscleName,
  planName,
} from "@rigor/i18n";
import { cardioTypes, type Exercise } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import {
  Dumbbell,
  HeartPulse,
  SearchX,
  StretchHorizontal,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { features } from "../../../lib/features";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  EmptyState,
  Field,
  fill,
  Header,
  Label,
  LineChart,
  ListLink,
  Note,
  row,
  Screen,
  SelectField,
  Text,
  useColors,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";
import { BodyMap } from "../body-map";
import { CreatorPlanList } from "../creator";

const t = copy.catalog;
const all = "all";

const loadKind = (ex: Exercise) => t.loadKinds[ex.loadKind];
const shortDate = (iso: string) =>
  new Date(iso).toDateString() === new Date().toDateString()
    ? t.today
    : new Date(iso).toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
      });
const signedKg = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${kg(Math.abs(value))}`;

function ExerciseRow({
  ex,
  progress,
  last = false,
}: {
  ex: Exercise;
  progress: ReturnType<typeof exerciseProgress>;
  /** No divider under the last row. */
  last?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/treinos/exercicio/${ex.id}`)}
      style={({ pressed }) => ({
        ...row,
        gap: 12,
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : 1,
        borderColor: c.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 12,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <BodyMap exercise={ex} width={24} />
      </View>
      <View style={fill}>
        <View style={{ ...row, gap: 6 }}>
          <Text weight="semibold" style={{ flexShrink: 1 }} numberOfLines={1}>
            {exerciseName(locale, ex)}
          </Text>
          {progress?.record && (
            <View
              style={{
                backgroundColor: c.dangerSurface,
                borderRadius: 99,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Text size={10} weight="semibold" tone="accent">
                {t.pr}
              </Text>
            </View>
          )}
        </View>
        <Text size={12} tone="muted">
          {muscleName(locale, ex.muscle)} · {loadKind(ex)}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 3 }}>
        {progress ? (
          <>
            <Text size={14} weight="semibold">
              {isTimed(ex.id)
                ? `${progress.last.reps} s`
                : `${kg(progress.last.loadKg)} kg × ${progress.last.reps}`}
            </Text>
            {progress.change !== null && (
              <Text size={12} tone={progress.change > 0 ? "success" : "muted"}>
                {progress.change === 0
                  ? t.steady
                  : `${progress.change > 0 ? "↑" : "↓"} ${signedKg(progress.change)} kg`}
              </Text>
            )}
          </>
        ) : (
          <Text size={12} tone="muted">
            {t.notDone}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
export function Library() {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>(all);
  const [only, setOnly] = useState(false);
  const [done, setDone] = useState(false);
  const [inPlan, setInPlan] = useState(false);
  const [kind, setKind] = useState<"exercises" | "mobility" | "cardio">(
    "exercises",
  );
  const profile = onboarding((s) => s.profile);
  const program = onboarding((s) => s.program);
  const history = workouts((s) => s.history);
  const progress = useMemo(
    () =>
      new Map(exercises.map((ex) => [ex.id, exerciseProgress(history, ex.id)])),
    [history],
  );
  const planIds = new Set(
    program?.days.flatMap((day) => day.exercises.map((p) => p.exercise.id)),
  );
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
  ).items.filter(
    (ex) => (!done || progress.get(ex.id)) && (!inPlan || planIds.has(ex.id)),
  );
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
      <View style={{ ...row, gap: 6 }}>
        {(["exercises", "mobility", "cardio"] as const).map((item) => (
          <View key={item} style={{ flex: 1, flexBasis: 0 }}>
            <Chip
              label={t.kinds[item]}
              selected={kind === item}
              onPress={() => setKind(item)}
            />
          </View>
        ))}
      </View>
      {kind === "mobility" ? (
        <MobilityList />
      ) : kind === "cardio" ? (
        <CardioList />
      ) : (
        <>
          <Field
            label={t.search}
            placeholder={t.searchExample}
            value={query}
            onChangeText={setQuery}
          />
          <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
            <Chip
              label={t.done}
              selected={done}
              onPress={() => setDone(!done)}
            />
            {program && (
              <Chip
                label={t.inPlan}
                selected={inPlan}
                onPress={() => setInPlan(!inPlan)}
              />
            )}
            {profile && (
              <Chip
                label={t.myGym}
                selected={only}
                onPress={() => setOnly(!only)}
              />
            )}
          </View>
          <SelectField
            label={t.muscleLabel}
            value={muscle}
            options={[all, ...muscleGroups].map((name) => ({
              value: name,
              label: name === all ? t.all : muscleName(locale, name),
            }))}
            onChange={setMuscle}
          />
          <View>
            {result.length ? (
              result.map((ex, index) => (
                <ExerciseRow
                  key={ex.id}
                  last={index === result.length - 1}
                  ex={ex}
                  progress={progress.get(ex.id) ?? null}
                />
              ))
            ) : (
              <EmptyState
                icon={SearchX}
                title={copy.emptyStates.catalog}
                body={t.empty}
                action={copy.emptyStates.clearFilters}
                onAction={() => {
                  setQuery("");
                  setMuscle(all);
                  setDone(false);
                  setInPlan(false);
                  setOnly(false);
                }}
              />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
function MobilityList() {
  return (
    <Card style={{ paddingVertical: 4, gap: 0 }}>
      {mobilityLibrary.map((item, index) => (
        <ListLink
          key={item.id}
          divider={index < mobilityLibrary.length - 1}
          glyph={StretchHorizontal}
          title={exerciseName(locale, item)}
          subtitle={`${t.areas[item.area]} · ${format(
            item.sides === 2 ? copy.hybrid.holdSides : copy.hybrid.hold,
            { seconds: item.holdSec },
          )}`}
          onPress={() => router.push(`/treinos/mobilidade/${item.id}`)}
        />
      ))}
    </Card>
  );
}
function CardioList() {
  return (
    <>
      <Card style={{ paddingVertical: 4, gap: 0 }}>
        {cardioTypes.map((type, index) => (
          <ListLink
            key={type}
            divider={index < cardioTypes.length - 1}
            glyph={HeartPulse}
            title={copy.hybrid.cardioTypes[type]}
            subtitle={type === "walk" ? t.walkOnly : t.zone2}
            onPress={() => router.push(`/treinos/cardio/${type}`)}
          />
        ))}
      </Card>
      <Note>{t.howToLog}</Note>
    </>
  );
}
/** Detail of a stretch from the mobility library. */
export function MobilityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = mobilityLibrary.find((entry) => entry.id === id);
  return (
    <Screen
      header={
        <Header back={() => router.back()} backLabel={copy.groups.back} />
      }
    >
      {item ? (
        <>
          <Label tone="ice">{t.areas[item.area]}</Label>
          <Display>{exerciseName(locale, item)}</Display>
          <Text tone="muted">
            {format(
              item.sides === 2 ? copy.hybrid.holdSides : copy.hybrid.hold,
              { seconds: item.holdSec },
            )}
          </Text>
          <Label>{t.howTo}</Label>
          {item.steps.map((step, i) => (
            <View key={step} style={{ ...row, alignItems: "flex-start" }}>
              <Display size={25} tone="ice">
                {i + 1}
              </Display>
              <Text style={{ flex: 1 }}>{exerciseStep(locale, step)}</Text>
            </View>
          ))}
          <Card callout>
            <Text size={13}>{t.whenMobility}</Text>
          </Card>
        </>
      ) : (
        <Text tone="muted">{t.notFound}</Text>
      )}
    </Screen>
  );
}
/** Guidance for a cardio type: easy zone 2 and intervals. */
export function CardioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const type = cardioTypes.find((entry) => entry === id);
  return (
    <Screen
      header={
        <Header back={() => router.back()} backLabel={copy.groups.back} />
      }
    >
      {type ? (
        <>
          <Label tone="accent">{t.kinds.cardio}</Label>
          <Display>{copy.hybrid.cardioTypes[type]}</Display>
          <Card>
            <Text>{t.zone2}</Text>
          </Card>
          <Card>
            <Text>{type === "walk" ? t.walkOnly : t.intervals}</Text>
          </Card>
          <Text size={13} tone="muted">
            {t.howToLog}
          </Text>
        </>
      ) : (
        <Text tone="muted">{t.notFound}</Text>
      )}
    </Screen>
  );
}
function Legend({ tone, label }: { tone: string; label: string }) {
  return (
    <View style={{ ...row, gap: 6 }}>
      <View
        style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tone }}
      />
      <Text size={12} tone="muted">
        {label}
      </Text>
    </View>
  );
}
export function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = exercises.find((item) => item.id === id);
  const history = workouts((s) => s.history);
  const c = useColors();
  const progress = ex ? exerciseProgress(history, ex.id) : null;
  const trend = ex ? strengthTrend(history, ex.id) : [];
  const first = progress?.sessions.at(-1);
  return (
    <Screen
      header={
        <Header back={() => router.back()} backLabel={copy.groups.back} />
      }
    >
      {ex ? (
        <>
          <Label tone="accent">
            {muscleName(locale, ex.muscle)} · {loadKind(ex)}
          </Label>
          <Display>{exerciseName(locale, ex)}</Display>
          <View style={{ ...row, gap: 14 }}>
            <Legend tone={c.primary} label={t.primary} />
            <Legend tone="#8A3337" label={t.secondary} />
          </View>
          <Card
            style={{
              ...row,
              justifyContent: "center",
              gap: 28,
              paddingVertical: 16,
            }}
          >
            {(["front", "back"] as const).map((view) => (
              <View key={view} style={{ alignItems: "center", gap: 6 }}>
                <BodyMap exercise={ex} view={view} width={88} />
                <Text size={12} tone="muted">
                  {view === "front" ? t.front : t.back}
                </Text>
              </View>
            ))}
          </Card>
          {progress ? (
            <>
              <View style={{ ...row, alignItems: "stretch" }}>
                <Card style={{ flex: 1, flexBasis: 0, gap: 2 }}>
                  <Text size={12} tone="muted">
                    {t.record}
                  </Text>
                  <Display size={28}>{kg(progress.best.loadKg)} kg</Display>
                  <Text size={12} tone="muted">
                    × {progress.best.reps} · {shortDate(progress.best.date)}
                  </Text>
                </Card>
                <Card style={{ flex: 1, flexBasis: 0, gap: 2 }}>
                  <Text size={12} tone="muted">
                    {t.oneRm}
                  </Text>
                  <Display size={28} tone="accent">
                    {kg(progress.e1rm)}
                  </Display>
                  {progress.e1rmChange !== null && first ? (
                    <Text
                      size={12}
                      tone={progress.e1rmChange > 0 ? "success" : "muted"}
                    >
                      {format(t.sinceStart, {
                        change: signedKg(progress.e1rmChange),
                        date: shortDate(first.date),
                      })}
                    </Text>
                  ) : (
                    <Text size={12} tone="muted">
                      kg
                    </Text>
                  )}
                </Card>
              </View>
              {trend.length > 1 && (
                <Card>
                  <Label>{t.evolution}</Label>
                  <LineChart
                    label={t.evolution}
                    unit="kg"
                    points={trend.map((point) => ({
                      label: shortDate(point.date),
                      value: point.value,
                    }))}
                  />
                </Card>
              )}
              <Card style={{ gap: 0 }}>
                <Label>{t.recent}</Label>
                {progress.sessions.slice(0, 5).map((session, index) => (
                  <View
                    key={session.date}
                    style={{
                      ...row,
                      justifyContent: "space-between",
                      paddingVertical: 10,
                      borderTopWidth: index ? 1 : 0,
                      borderColor: c.border,
                    }}
                  >
                    <Text>{shortDate(session.date)}</Text>
                    <Text tone="muted">
                      {kg(session.loadKg)} kg · {session.reps.join(", ")}
                    </Text>
                  </View>
                ))}
              </Card>
            </>
          ) : (
            <Card>
              <Text tone="muted">{t.noSets}</Text>
            </Card>
          )}
          <Label>{t.howTo}</Label>
          {ex.steps.map((step, i) => (
            <View key={step} style={{ ...row, alignItems: "flex-start" }}>
              <Display size={25} tone="accent">
                {i + 1}
              </Display>
              <Text style={{ flex: 1 }}>{exerciseStep(locale, step)}</Text>
            </View>
          ))}
          <Label>{t.variations}</Label>
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            {exercises
              .filter((x) => x.id !== id && x.pattern === ex.pattern)
              .slice(0, 6)
              .map((x) => (
                <ListLink
                  key={x.id}
                  title={exerciseName(locale, x)}
                  subtitle={`${muscleName(locale, x.muscle)} · ${loadKind(x)}`}
                  onPress={() => router.push(`/treinos/exercicio/${x.id}`)}
                />
              ))}
          </Card>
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
