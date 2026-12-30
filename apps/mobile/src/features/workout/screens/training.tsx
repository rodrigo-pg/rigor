import {
  adaptDay,
  availableSwaps,
  canAddSessionSet,
  isTimed,
  kg,
  placeEquipment,
  planProgress,
  plates,
  sessionSetLimit,
  sessionVolume,
  warmupSets,
} from "@rigor/domain";
import { injuryInterval } from "@rigor/domain/injury";
import { adjustForRecovery, prescribeDay } from "@rigor/domain/progression";
import { recordMetrics, sessionRecords } from "@rigor/domain/records";
import { contentText, exerciseName, format, muscleName } from "@rigor/i18n";
import type {
  Effort,
  OnboardingInput,
  Prescription,
  Program,
  Session,
} from "@rigor/shared-types";
import { placeKinds, regions } from "@rigor/shared-types";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeftRight,
  Bell,
  Check,
  Dumbbell,
  Info,
  MapPin,
  Play,
  Plus,
  SlidersHorizontal,
  Target,
  X,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, View } from "react-native";
import { features } from "../../../lib/features";
import { haptic } from "../../../lib/haptics";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Celebration,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Icon,
  IconButton,
  Label,
  ListLink,
  Note,
  NumberWithUnit,
  Option,
  PillButton,
  ProgressSegments,
  Ring,
  row,
  Screen,
  SelectField,
  Symbol,
  Text,
  useColors,
} from "../../../ui";
import { showToast } from "../../../ui/snackbar";
import { useBillingStatus } from "../../billing";
import { QuotaWarning } from "../../billing/screens/paywall";
import { DailyTiles } from "../../nutrition/screens/daily-tiles";
import { NutritionSummary } from "../../nutrition/screens/nutrition";
import { decimal, onboarding } from "../../onboarding";
import { useGyms } from "../../profile/gyms";
import { StreakLink } from "../../social/screens/streak";
import { useStartWorkout } from "../api";
import { useWorkoutSummary } from "../api/summary";
import { useRestNotification } from "../rest-notification";
import {
  adjusted,
  cardioTotals,
  command,
  currentPlace,
  elapsed,
  inProgress,
  localDay,
  nextBlock,
  nextExercise,
  type Place,
  togglePause,
  workouts,
} from "../store";
import { type WeekDay, weekProgress } from "../week";
import { BlockCard, BlockStep, blockTitle, StageBar } from "./blocks";
import { ClockPill, ConfirmCancel, Pill } from "./controls";
import { HoldTimer } from "./hold-timer";

const prescribeWithRecovery: typeof prescribeDay = (
  day,
  history,
  inventory,
  deload,
  equipment,
) =>
  adjustForRecovery(
    prescribeDay(day, history, inventory, deload, equipment),
    history,
    Date.now(),
  );

/**
 * Where the plan is: index of today's day and the week, counting only the
 * workouts done since the plan started (a redone onboarding starts at A).
 */
function planCycle(program: Program | undefined, history: Session[]) {
  const total = program?.days.length ?? 0;
  const done = planProgress(
    history,
    program?.startedAt ?? onboarding.getState().planStartedAt,
  );
  return {
    index: total ? done % total : 0,
    week: total ? Math.floor(done / total) + 1 : 1,
  };
}
/**
 * Today's planned day, prescribed; at another place ("Treinar em outro
 * lugar") it first adapts to that place's equipment.
 */
function plannedDay(
  program: Program | undefined,
  history: Session[],
  profile: OnboardingInput | undefined,
  place: Place | undefined,
) {
  const { index, week } = planCycle(program, history);
  const base = program?.days[index];
  if (!base) return undefined;
  const day = place && profile ? adaptDay(base, place, profile) : base;
  return prescribeWithRecovery(
    day,
    history,
    place ? (place.plates ?? []) : (profile?.plates ?? []),
    week === program?.deloadWeek,
    place?.equipment ?? profile?.equipment,
  );
}
const d = copy.today;
const dayNames = copy.onboarding.days;
const e = copy.series;
const f = copy.session;

function WeekDot({
  initial,
  status,
}: {
  initial: string;
  status: WeekDay["status"];
}) {
  const c = useColors();
  const done = status === "done";
  return (
    <View style={{ alignItems: "center", gap: 6, flex: 1 }}>
      <Text
        size={12}
        weight="semibold"
        tone={status === "today" ? "accent" : "muted"}
      >
        {initial}
      </Text>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: done ? c.success : "transparent",
          borderWidth: done ? 0 : status === "rest" ? 0 : 2,
          borderStyle: status === "planned" ? "dashed" : "solid",
          borderColor:
            status === "today"
              ? c.accent
              : status === "missed"
                ? c.border
                : c.muted,
        }}
      >
        {done ? (
          <Icon glyph={Check} size={16} tone="onPrimary" />
        ) : status === "rest" ? (
          <View
            style={{
              width: 4,
              height: 4,
              borderRadius: 2,
              backgroundColor: c.border,
            }}
          />
        ) : status === "missed" ? (
          <Icon glyph={X} size={14} tone="muted" />
        ) : null}
      </View>
    </View>
  );
}
const placeName = (place: Place) =>
  place.kind === "gym"
    ? (place.name ?? d.placeGym)
    : (d.placeKinds[place.kind]?.[0] ?? place.kind);
/** Home: where today's session happens (quiet link, or the active place). */
function PlaceLine({ place }: { place: Place | undefined }) {
  if (!place)
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/ajustar-treino")}
        hitSlop={8}
        style={({ pressed }) => ({
          ...row,
          gap: 6,
          alignSelf: "flex-start",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon glyph={MapPin} tone="accent" size={14} />
        <Text size={13} weight="semibold" tone="accent">
          {d.placeLink}
        </Text>
      </Pressable>
    );
  const [year, month, day] = place.until.split("-").map(Number);
  const until = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  return (
    <Card callout style={{ ...row, paddingVertical: 10 }}>
      <Icon glyph={MapPin} tone="accent" size={18} />
      <Text size={13} style={fill}>
        {place.travel
          ? format(d.travelUntil, {
              place: placeName(place),
              date: until.toLocaleDateString(locale, {
                day: "numeric",
                month: "short",
              }),
            })
          : format(d.placeToday, { place: placeName(place) })}
      </Text>
      <PillButton
        label={d.placeEnd}
        tone="text"
        onPress={() => workouts.setState({ place: undefined })}
      />
    </Card>
  );
}
export function Today() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const active = workouts((s) => s.active);
  const history = workouts((s) => s.history);
  const override = workouts((s) => s.duration);
  // The routine's session length applies unless today's was adjusted.
  const duration = override ?? profile?.durationMin;
  const syncError = workouts((s) => s.syncError);
  const start = useStartWorkout();
  const billing = useBillingStatus(!!profile);
  const quota =
    billing.data?.quotaEnforced && !billing.data.premium
      ? billing.data.freeQuota
      : undefined;
  const place = currentPlace(workouts((s) => s.place));
  const raw = plannedDay(program, history, profile, place);
  const day =
    raw && adjusted(raw, duration, place ? place.plates : profile?.plates);
  const resume = active && inProgress(active) ? active : undefined;
  const title = day
    ? format(d.workout, {
        label: day.label,
        focus: contentText(locale, day.focus),
      })
    : d.yourWorkout;
  const planStartedAt = onboarding((s) => s.planStartedAt);
  const scheduled =
    profile?.days ?? program?.days.map((item) => item.weekday) ?? [];
  const completed = history.flatMap((item) =>
    item.completedAt ? [item.completedAt] : [],
  );
  const earliest = completed.at(-1) ?? planStartedAt;
  const week = weekProgress(
    completed,
    scheduled,
    new Date(),
    earliest ? new Date(earliest) : undefined,
  );
  const planned = scheduled.length;
  const action = () => {
    if (resume) return router.push(`/treino/${resume.session.id}`);
    if (quota?.remaining === 0) return router.push("/paywall");
    if (raw && profile)
      start.mutate(
        {
          day: raw,
          profile,
          duration,
          place,
          dayIndex: planCycle(program, history).index,
        },
        {
          onSuccess: (session) => router.push(`/treino/${session.id}`),
          onError: (error) => {
            if (error.message === "BILLING_FREE_QUOTA_EXCEEDED") {
              void billing.refetch();
              router.push("/paywall");
            }
          },
        },
      );
  };
  return (
    <Screen
      tab
      refresh
      footer={
        day && !resume ? (
          <Button
            label={start.isPending ? d.preparing : d.start}
            disabled={
              start.isPending ||
              (!day.exercises.length && !day.blocks?.length) ||
              Boolean(active?.queue.length)
            }
            onPress={action}
          />
        ) : undefined
      }
    >
      <Symbol />
      {quota && quota.remaining <= 1 && !resume && (
        <QuotaWarning quota={quota} />
      )}
      <Label>
        {new Date().toLocaleDateString(locale, {
          weekday: "short",
          day: "numeric",
          month: "short",
        })}
        {program &&
          format(d.week, {
            week: Math.min(program.weeks, planCycle(program, history).week),
            weeks: program.weeks,
          })}
      </Label>
      {/* One line: the size follows the title length and shrinks to fit. */}
      <Display
        size={title.length > 20 ? 30 : title.length > 15 ? 34 : 40}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {title}
      </Display>
      {program && !resume && <PlaceLine place={place} />}
      {program && (
        <Card>
          <View
            accessible
            accessibilityLabel={`${d.weekTitle}: ${week
              .map(
                (item) =>
                  `${dayNames[item.weekday - 1] ?? ""}, ${d.dayStatus[item.status]}`,
              )
              .join("; ")}`}
            style={{ ...row, justifyContent: "space-between" }}
          >
            <Label>{d.weekTitle}</Label>
            <Text size={12} tone="muted">
              {format(d.weekCount, {
                done: week.filter((item) => item.status === "done").length,
                total: planned,
              })}
            </Text>
          </View>
          <View style={{ ...row, justifyContent: "space-between" }}>
            {week.map((item) => (
              <WeekDot
                key={item.weekday}
                initial={(dayNames[item.weekday - 1] ?? "")[0] ?? ""}
                status={item.status}
              />
            ))}
          </View>
          {/* Activities outside the plan count toward the week: a quiet
              link here instead of a full row at the bottom of Home. */}
          {!resume && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={copy.activities.linkHint}
              onPress={() => router.push("/atividade")}
              hitSlop={8}
              style={({ pressed }) => ({
                ...row,
                gap: 6,
                alignSelf: "flex-start",
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon glyph={Plus} tone="accent" size={14} />
              <Text size={13} weight="semibold" tone="accent">
                {copy.activities.link}
              </Text>
              <Text size={12} tone="muted">
                · {copy.activities.weekHint}
              </Text>
            </Pressable>
          )}
        </Card>
      )}
      {!day ? (
        <>
          <Card>
            <Text tone="muted">{d.planLater}</Text>
          </Card>
          <Button
            label={d.buildPlan}
            onPress={() => router.replace("/bem-vindo")}
          />
        </>
      ) : (
        <>
          {day.exercises.length > 0 && (
            <Card>
              <View style={{ ...row, justifyContent: "space-between" }}>
                <Text size={12} tone="muted">
                  {format(d.summary, {
                    exercises: day.exercises.length,
                    sets: day.exercises.reduce(
                      (sum, item) => sum + item.sets,
                      0,
                    ),
                  })}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={12}
                  onPress={() => router.push("/ajustar-treino")}
                  style={({ pressed }) => ({
                    ...row,
                    gap: 4,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Icon glyph={SlidersHorizontal} tone="accent" size={14} />
                  <Text size={12} weight="semibold" tone="accent">
                    {format(d.adjust, { minutes: day.durationMin })}
                  </Text>
                </Pressable>
              </View>
              {day.exercises.map((item, index) => (
                <ListLink
                  key={item.exercise.id}
                  divider={index < day.exercises.length - 1}
                  title={exerciseName(locale, item.exercise)}
                  subtitle={
                    isTimed(item.exercise.id)
                      ? `${item.sets} × ${item.reps} s`
                      : `${item.sets} × ${item.reps} · ${item.loadKg ? `${kg(item.loadKg)} kg` : d.bodyweight}`
                  }
                  onPress={() =>
                    router.push({
                      pathname: "/porque-carga",
                      params: { exerciseId: item.exercise.id },
                    })
                  }
                />
              ))}
            </Card>
          )}
          {day.blocks?.map((block) => (
            <BlockCard key={block.id} block={block} />
          ))}
        </>
      )}
      {!resume &&
        profile?.injuries
          .filter(
            (item) =>
              !item.lastCheckInAt ||
              Date.now() - Date.parse(item.lastCheckInAt) >= injuryInterval,
          )
          .map((item) => (
            <ListLink
              key={item.region}
              title={format(d.checkIn, {
                region:
                  copy.onboarding.regions[regions.indexOf(item.region)] ??
                  item.region,
              })}
              subtitle={d.checkInHint}
              onPress={() =>
                router.push({
                  pathname: "/check-in-lesao",
                  params: { id: item.region },
                })
              }
            />
          ))}
      {day && <NutritionSummary />}
      {day && <DailyTiles />}
      {!resume && <StreakLink />}
      {syncError && <Text tone="warning">{syncError}</Text>}
      {start.error && start.error.message !== "BILLING_FREE_QUOTA_EXCEEDED" && (
        <Text tone="warning" accessibilityRole="alert">
          {d.startFailed}
        </Text>
      )}
    </Screen>
  );
}
const spans = [1, 3, 7, 14] as const;
type Choice = Omit<Place, "until" | "travel">;
/** "Ajustar o treino": session length and where it happens today/this trip. */
export function Adjust() {
  const current = workouts((s) => s.duration);
  const saved = currentPlace(workouts((s) => s.place));
  const history = workouts((s) => s.history);
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const gyms = useGyms().items.filter((gym) => !gym.active);
  const [minutes, set] = useState(current ?? profile?.durationMin ?? 60);
  const [choice, setChoice] = useState<Choice | undefined>(
    saved && {
      kind: saved.kind,
      gymId: saved.gymId,
      name: saved.name,
      equipment: saved.equipment,
      plates: saved.plates,
      stacks: saved.stacks,
    },
  );
  const [span, setSpan] = useState<number>(
    saved?.travel
      ? Math.max(
          2,
          Math.round(
            (Date.parse(`${saved.until}T12:00:00`) -
              Date.parse(`${localDay()}T12:00:00`)) /
              86_400_000,
          ) + 1,
        )
      : 1,
  );
  const place: Place | undefined = choice && {
    ...choice,
    until: localDay(span - 1),
    travel: span > 1,
  };
  const day = plannedDay(program, history, profile, place);
  const preview =
    day && adjusted(day, minutes, place ? place.plates : profile?.plates);
  const options: (Choice & { title: string; description: string })[] = [
    ...gyms.map((gym) => ({
      kind: "gym" as const,
      gymId: gym.id,
      name: gym.name,
      equipment: gym.equipment,
      plates: gym.plates,
      stacks: gym.stacks,
      title: gym.name,
      description: d.placeGym,
    })),
    ...placeKinds.map((kind) => ({
      kind,
      equipment: placeEquipment[kind],
      title: d.placeKinds[kind]?.[0] ?? kind,
      description: d.placeKinds[kind]?.[1] ?? "",
    })),
  ];
  return (
    <Screen
      header={<Header back={() => router.back()}>{d.adjustTitle}</Header>}
      footer={
        <Button
          label={d.apply}
          onPress={() => {
            workouts.setState({ duration: minutes, place });
            router.back();
          }}
        />
      }
    >
      <Display>{d.howLong}</Display>
      <Text tone="muted">{d.cutAccessories}</Text>
      <View style={{ ...row, flexWrap: "wrap" }}>
        {[30, 45, 60, 75, 90].map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={n === minutes}
            onPress={() => set(n)}
          />
        ))}
      </View>
      {/* "Treinar em outro lugar": only the coming sessions adapt. */}
      <SelectField
        label={d.placeTitle}
        value={choice ? (choice.gymId ?? choice.kind) : "usual"}
        options={[
          {
            value: "usual",
            label: d.placeUsual,
            description: profile?.gymName ?? d.noGym,
          },
          ...options.map((item) => ({
            value: item.gymId ?? item.kind,
            label: item.title,
            description: item.description,
          })),
        ]}
        onChange={(value) => {
          const found = options.find(
            (item) => (item.gymId ?? item.kind) === value,
          );
          if (!found) return setChoice(undefined);
          const { title: _title, description: _description, ...item } = found;
          setChoice(item);
        }}
      />
      {choice && (
        <>
          <Label>{d.placeHowLong}</Label>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {spans.map((n, index) => (
              <Chip
                key={n}
                label={d.placeSpans[index] ?? String(n)}
                selected={span === n}
                onPress={() => setSpan(n)}
              />
            ))}
          </View>
          <Note icon={MapPin}>{d.placeHint}</Note>
        </>
      )}
      {preview && (
        <Card>
          <Text weight="semibold">{format(d.withMinutes, { minutes })}</Text>
          {preview.exercises.map((item) => (
            <View style={row} key={item.exercise.id}>
              <Text style={fill}>{exerciseName(locale, item.exercise)}</Text>
              <Text tone="muted">{format(d.sets, { count: item.sets })}</Text>
            </View>
          ))}
          {preview.blocks?.map((block) => (
            <View style={row} key={block.id}>
              <Text style={fill}>{blockTitle(block)}</Text>
              <Text tone="muted">
                {format(copy.hybrid.minutes, { minutes: block.minutes })}
              </Text>
            </View>
          ))}
          {preview.durationMin > minutes && (
            <Text tone="warning">
              {format(d.needsMinutes, { minutes: preview.durationMin })}
            </Text>
          )}
        </Card>
      )}
    </Screen>
  );
}
const clock = (n: number) =>
  `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
const go = (id: string, page = "") =>
  router.replace(`/treino/${id}${page ? `/${page}` : ""}`);
function useActive() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const active = workouts((s) => s.active);
  return active?.session.id === sessionId ? active : undefined;
}
function NoWorkout() {
  return (
    <Screen>
      <Display>{d.notFound}</Display>
      <Button label={d.backToday} onPress={() => router.replace("/hoje")} />
    </Screen>
  );
}
export function Series() {
  useKeepAwake();
  const active = useActive();
  const session = active?.session;
  const item = session && nextExercise(session);
  const [values, setValues] = useState({ key: "", load: "", reps: "" });
  const [editing, setEditing] = useState<{
    exerciseId: string;
    set: number;
    load: string;
    reps: string;
    confirmDelete: boolean;
  }>();
  const [error, setError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!active || !session) return <NoWorkout />;
  if (session.abandonedAt) return <NoWorkout />;
  // A chosen step wins; otherwise strength first, then cardio and mobility.
  const chosen = session.day.blocks?.find(
    (entry) =>
      entry.id === active.focus &&
      !session.blockLogs?.[entry.id] &&
      !session.skipped?.includes(entry.id),
  );
  const block = session.completedAt
    ? undefined
    : (chosen ?? (item ? undefined : nextBlock(session)));
  if (block)
    return (
      <BlockStep
        key={block.id}
        session={session}
        block={block}
        header={(footer, body) => (
          <Screen
            header={
              <Header
                back={() => router.replace("/hoje")}
                right={
                  <IconButton
                    icon={X}
                    label={d.cancel}
                    onPress={() => setConfirmCancel(true)}
                  />
                }
              >
                <Text size={12} tone="muted" style={{ textAlign: "center" }}>
                  {format(e.workout, { label: session.day.label })}
                </Text>
                <ClockPill
                  seconds={elapsed(active, now)}
                  paused={Boolean(active.pausedAt)}
                />
              </Header>
            }
            footer={footer}
          >
            {confirmCancel && (
              <ConfirmCancel
                onKeep={() => setConfirmCancel(false)}
                onCancelled={() => router.replace("/hoje")}
              />
            )}
            {body}
          </Screen>
        )}
      />
    );
  if (!item || session.completedAt)
    return (
      <Screen
        header={
          <Header back={() => router.replace("/hoje")}>
            {format(e.workout, { label: session.day.label })}
          </Header>
        }
        footer={
          <Button
            label={session.completedAt ? e.viewSummary : e.finish}
            disabled={
              !session.entries.length &&
              !Object.keys(session.blockLogs ?? {}).length
            }
            onPress={() => {
              if (!session.completedAt) command({ type: "complete" });
              go(session.id, "resumo");
            }}
          />
        }
      >
        <StageBar session={session} />
        <Display>{session.entries.length ? e.allLogged : e.noneLogged}</Display>
        <Text tone="muted">
          {format(e.setsInWorkout, { count: session.entries.length })}
        </Text>
      </Screen>
    );
  const entries = session.entries
    .filter((entry) => entry.exerciseId === item.exercise.id)
    .sort((a, b) => a.set - b.set);
  const warmups = entries.length ? [] : warmupSets(item, active.profile.plates);
  const limit = sessionSetLimit(session, item);
  const set =
    Array.from({ length: limit }, (_, index) => index + 1).find(
      (index) => !entries.some((entry) => entry.set === index),
    ) ?? limit + 1;
  const lastSet = entries.length + 1 >= limit;
  const key = `${item.exercise.id}-${set}`;
  const last = entries.at(-1);
  const load =
    values.key === key ? values.load : kg(last?.loadKg ?? item.loadKg);
  const reps = values.key === key ? values.reps : String(item.reps);
  // Holds are logged in seconds (stored in `reps`); body holds have no load.
  const timed = isTimed(item.exercise.id);
  const loaded = !timed || item.exercise.loadKind !== "body";
  const record = () => {
    if (set > limit) {
      go(session.id, "esforco");
      return;
    }
    const loadKg = decimal(load);
    const repetitions = decimal(reps);
    if (
      !(
        loadKg >= 0 &&
        loadKg <= 1000 &&
        Number.isInteger(repetitions) &&
        repetitions >= 1 &&
        repetitions <= 99
      )
    ) {
      setError(e.checkValues);
      return;
    }
    try {
      command(
        {
          type: "log_set",
          entry: {
            exerciseId: item.exercise.id,
            set,
            loadKg,
            reps: repetitions,
          },
        },
        !lastSet ? Date.now() + item.restSec * 1000 : undefined,
      );
      haptic.step();
      go(session.id, lastSet ? "esforco" : "descanso");
    } catch (err) {
      setError(err instanceof Error ? err.message : e.notLogged);
    }
  };
  return (
    <Screen
      header={
        <Header
          back={() => router.replace("/hoje")}
          right={
            <IconButton
              icon={X}
              label={d.cancel}
              onPress={() => setConfirmCancel(true)}
            />
          }
        >
          <Text size={12} tone="muted" style={{ textAlign: "center" }}>
            {format(e.progress, {
              label: session.day.label,
              index: session.day.exercises.indexOf(item) + 1,
              total: session.day.exercises.length,
            })}
          </Text>
          <ClockPill
            seconds={elapsed(active, now)}
            paused={Boolean(active.pausedAt)}
          />
        </Header>
      }
      footer={
        <>
          {error && (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          )}
          {active.pausedAt ? (
            <Button
              label={d.unpause}
              icon={Play}
              onPress={() => togglePause()}
            />
          ) : (
            <Button
              label={set > limit ? e.rateEffort : format(e.logSet, { set })}
              onPress={record}
            />
          )}
        </>
      }
    >
      <StageBar session={session} />
      <ProgressSegments
        step={session.day.exercises.indexOf(item) + 1}
        total={session.day.exercises.length}
      />
      {confirmCancel && (
        <ConfirmCancel
          onKeep={() => setConfirmCancel(false)}
          onCancelled={() => router.replace("/hoje")}
        />
      )}
      {active.pausedAt ? (
        <Card tone="raised" accessibilityLiveRegion="polite">
          <Text weight="semibold">{d.paused}</Text>
          <Text size={13} tone="muted">
            {d.pausedHint}
          </Text>
        </Card>
      ) : null}
      <Display>{exerciseName(locale, item.exercise)}</Display>
      <View style={{ ...row, gap: 8 }}>
        <Pill
          glyph={Info}
          label={e.viewForm}
          onPress={() => router.push(`/treinos/exercicio/${item.exercise.id}`)}
        />
        <Pill
          glyph={ArrowLeftRight}
          label={e.swap}
          onPress={() => go(session.id, "trocar")}
        />
        {features.focusMode && (
          <Pill
            glyph={Target}
            label={e.focusMode}
            onPress={() => router.push("/modo-foco")}
          />
        )}
      </View>
      <Card tone="dangerSurface">
        <View style={{ ...row, justifyContent: "space-between" }}>
          <Label tone="accent">{e.suggestion}</Label>
          <Button
            label={e.why}
            variant="ghost"
            onPress={() =>
              router.push({
                pathname: "/porque-carga",
                params: { exerciseId: item.exercise.id },
              })
            }
          />
        </View>
        {timed ? (
          <NumberWithUnit
            value={String(item.reps)}
            unit={format(e.prescriptionTimed, { sets: item.sets })}
          />
        ) : (
          <NumberWithUnit
            value={kg(item.loadKg)}
            unit={format(e.prescription, { reps: item.reps, sets: item.sets })}
          />
        )}
      </Card>
      {item.recoveryAdjusted && <Text tone="muted">{e.recovery}</Text>}
      {item.rir && (
        <Text tone="muted">{format(e.reserve, { rir: item.rir })}</Text>
      )}
      {warmups.length > 0 && (
        <Card>
          <Label>{e.warmup}</Label>
          {warmups.map(({ loadKg, reps }, index) => (
            <Text key={reps}>
              {index + 1}. {kg(loadKg)} kg × {reps} reps
            </Text>
          ))}
          <Text tone="muted" size={12}>
            {e.warmupHint}
          </Text>
        </Card>
      )}
      {entries.map((entry) => {
        const draft =
          editing?.exerciseId === entry.exerciseId && editing.set === entry.set
            ? editing
            : undefined;
        return draft ? (
          <Card key={entry.set}>
            <Label>{format(e.editSet, { set: entry.set })}</Label>
            {loaded && (
              <Field
                label={e.loggedLoad}
                value={draft.load}
                keyboardType="decimal-pad"
                onChangeText={(load) => setEditing({ ...draft, load })}
              />
            )}
            <Field
              label={timed ? e.loggedSeconds : e.loggedReps}
              value={draft.reps}
              keyboardType="number-pad"
              onChangeText={(reps) => setEditing({ ...draft, reps })}
            />
            <Button
              label={e.saveSet}
              onPress={() => {
                try {
                  if (!draft.load.trim() || !draft.reps.trim())
                    throw new Error(e.missingValues);
                  command({
                    type: "update_set",
                    entry: {
                      ...entry,
                      loadKg: decimal(draft.load),
                      reps: decimal(draft.reps),
                    },
                  });
                  setEditing(undefined);
                  setError("");
                } catch (err) {
                  setError(err instanceof Error ? err.message : e.editFailed);
                }
              }}
            />
            <View style={row}>
              <Button
                variant="outline"
                style={{ flex: 1, flexBasis: 0, minWidth: 0 }}
                label={e.deleteSet}
                onPress={() => {
                  // Deletes right away; the snackbar logs it again on Undo.
                  try {
                    command({
                      type: "delete_set",
                      exerciseId: entry.exerciseId,
                      set: entry.set,
                    });
                    setEditing(undefined);
                    setValues({ key: "", load: "", reps: "" });
                    setError("");
                    haptic.tap();
                    showToast(format(e.setDeleted, { set: entry.set }), {
                      label: copy.undo,
                      run: () => {
                        try {
                          command({ type: "log_set", entry });
                        } catch {
                          // The workout moved on (finished or another set
                          // took the slot): nothing to restore.
                        }
                      },
                    });
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : e.deleteFailed,
                    );
                  }
                }}
              />
              <Button
                variant="outline"
                style={{ flex: 1, flexBasis: 0, minWidth: 0 }}
                label={e.cancel}
                onPress={() => {
                  setEditing(undefined);
                  setError("");
                }}
              />
            </View>
          </Card>
        ) : (
          <View style={row} key={entry.set}>
            <Text tone="success">{entry.set}</Text>
            <Text style={fill}>
              {timed
                ? `${loaded ? `${kg(entry.loadKg)} kg · ` : ""}${entry.reps} s`
                : `${kg(entry.loadKg)} kg × ${entry.reps}`}
            </Text>
            <Button
              variant="ghost"
              label={format(e.editSet, { set: entry.set })}
              onPress={() => {
                setError("");
                setEditing({
                  exerciseId: entry.exerciseId,
                  set: entry.set,
                  load: kg(entry.loadKg),
                  reps: String(entry.reps),
                  confirmDelete: false,
                });
              }}
            />
          </View>
        );
      })}
      {set <= limit && timed && (
        <Card style={{ gap: 12 }}>
          <HoldTimer
            key={key}
            target={item.reps}
            onDone={(seconds) =>
              setValues({ key, load, reps: String(seconds) })
            }
          />
          <View style={{ flexDirection: "row", gap: 12 }}>
            {loaded && (
              <View style={fill}>
                <Field
                  label={e.load}
                  unit="kg"
                  value={load}
                  keyboardType="decimal-pad"
                  onChangeText={(value) =>
                    setValues({ key, load: value, reps })
                  }
                />
              </View>
            )}
            <View style={fill}>
              <Field
                label={e.seconds}
                unit="s"
                value={reps}
                keyboardType="number-pad"
                onChangeText={(value) => setValues({ key, load, reps: value })}
              />
            </View>
          </View>
        </Card>
      )}
      {set <= limit && !timed && (
        <Card style={{ flexDirection: "row", gap: 12 }}>
          <View style={fill}>
            <Field
              label={e.load}
              unit="kg"
              value={load}
              keyboardType="decimal-pad"
              onChangeText={(value) => setValues({ key, load: value, reps })}
            />
          </View>
          <View style={fill}>
            <Field
              label={e.reps}
              value={reps}
              keyboardType="number-pad"
              onChangeText={(value) => setValues({ key, load, reps: value })}
            />
          </View>
        </Card>
      )}
      {item.exercise.loadKind === "bar" && (
        <ListLink
          glyph={Dumbbell}
          title={e.plates}
          onPress={() =>
            router.push({
              pathname: "/anilhas",
              params: { load: String(decimal(load)) },
            })
          }
        />
      )}
    </Screen>
  );
}
export function Rest() {
  useKeepAwake();
  const active = useActive();
  const notice = useRestNotification(active?.restUntil);
  const [noticeDenied, setNoticeDenied] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  if (!active) return <NoWorkout />;
  const { session, restUntil } = active;
  const item = nextExercise(session);
  const remaining = Math.max(0, Math.ceil(((restUntil ?? now) - now) / 1000));
  // Rest over while the screen is open: one success buzz.
  const buzzed = useRef(false);
  useEffect(() => {
    if (remaining > 0) buzzed.current = false;
    else if (restUntil && !buzzed.current) {
      buzzed.current = true;
      haptic.success();
    }
  }, [remaining, restUntil]);
  const change = (seconds: number) =>
    workouts.setState({
      active: {
        ...active,
        restUntil: Math.max(
          Date.now(),
          (restUntil ?? Date.now()) + seconds * 1000,
        ),
      },
    });
  return (
    <Screen
      header={<Header back={() => go(session.id)}>{e.rest}</Header>}
      footer={<Button label={e.ready} onPress={() => go(session.id)} />}
    >
      <View style={{ alignItems: "center", marginTop: 36 }}>
        <Ring size={232} progress={remaining / (item?.restSec ?? 120)}>
          <Display size={76}>{clock(remaining)}</Display>
          <Text tone="muted">
            {remaining
              ? format(f.restOf, { time: clock(item?.restSec ?? 120) })
              : f.restDone}
          </Text>
        </Ring>
      </View>
      <View style={{ ...row, flexWrap: "wrap", justifyContent: "center" }}>
        <Button variant="outline" label="−15 s" onPress={() => change(-15)} />
        <Button variant="outline" label="+15 s" onPress={() => change(15)} />
        <Button
          variant="outline"
          label={f.skip}
          onPress={() => go(session.id)}
        />
      </View>
      {remaining > 0 && notice.canEnable && (
        <Button
          variant="outline"
          icon={Bell}
          label={f.notifyRest}
          onPress={() =>
            void notice.enable().then((granted) => setNoticeDenied(!granted))
          }
        />
      )}
      {remaining > 0 && noticeDenied && (
        <Text tone="muted" accessibilityRole="alert">
          {f.notifyDenied}
        </Text>
      )}
      {item && (
        <Card>
          <Label>{f.next}</Label>
          <Display size={27}>
            {format(f.nextSet, {
              set:
                session.entries.filter(
                  (entry) => entry.exerciseId === item.exercise.id,
                ).length + 1,
            })}
          </Display>
          <Text>
            {exerciseName(locale, item.exercise)} ·{" "}
            {format(isTimed(item.exercise.id) ? f.secondsShort : f.repsShort, {
              count: item.reps,
            })}
          </Text>
        </Card>
      )}
    </Screen>
  );
}
export function EffortScreen() {
  const active = useActive();
  const history = workouts((state) => state.history);
  const program = onboarding((state) => state.program);
  const [effort, set] = useState<Effort>();
  if (!active) return <NoWorkout />;
  const { session } = active;
  const item = nextExercise(session);
  if (!item) return <NoWorkout />;
  const entries = session.entries
    .filter((entry) => entry.exerciseId === item.exercise.id)
    .sort((a, b) => a.set - b.set);
  const total = entries.length;
  const plannedItem =
    program?.days
      .find((day) => day.label === session.day.label)
      ?.exercises.find((entry) => entry.exercise.id === item.exercise.id) ??
    item;
  const preview =
    effort && total
      ? prescribeDay(
          { ...session.day, exercises: [plannedItem] },
          [
            {
              ...session,
              efforts: { ...session.efforts, [item.exercise.id]: effort },
            },
            ...history.filter((previous) => previous.id !== session.id),
          ],
          active.profile.plates,
          false,
          active.profile.equipment,
        ).exercises[0]
      : undefined;
  const finish = () => {
    const current = workouts.getState().active?.session ?? session;
    // Cardio and mobility still to do keep the workout open.
    if (nextExercise(current) || nextBlock(current)) go(session.id);
    else {
      if (session.entries.length) {
        command({ type: "complete" });
        go(session.id, "resumo");
      } else go(session.id);
    }
  };
  return (
    <Screen
      header={
        <Header back={() => go(session.id)}>
          {exerciseName(locale, item.exercise)}
        </Header>
      }
      footer={
        <Button
          label={f.continue}
          disabled={!effort || !total}
          onPress={() => {
            if (effort) {
              command({
                type: "set_effort",
                exerciseId: item.exercise.id,
                effort,
              });
              finish();
            }
          }}
        />
      }
    >
      <Display>{f.howWasIt}</Display>
      <Text tone="muted">
        {format(f.setsCount, { count: total })} ·{" "}
        {entries
          .map(({ exerciseId, loadKg, reps }) =>
            isTimed(exerciseId) ? `${reps} s` : `${kg(loadKg)} kg × ${reps}`,
          )
          .join(" · ")}
      </Text>
      {(["easy", "ideal", "hard"] as const).map((id, i) => (
        <Option
          key={id}
          selected={effort === id}
          title={f.efforts[i] ?? id}
          description={f.effortDetails[i]}
          onPress={() => {
            haptic.tap();
            set(id);
          }}
        />
      ))}
      {preview && (
        <Card callout>
          <Label tone="accent">{f.projection}</Label>
          <Text>
            {isTimed(preview.exercise.id)
              ? format(f.secondsShort, { count: preview.reps })
              : `${kg(preview.loadKg)} kg × ${format(f.repsShort, { count: preview.reps })}`}
          </Text>
          <Text size={12} tone="muted">
            {reasons[preview.ruleId]} {f.projectionNote}
          </Text>
        </Card>
      )}
      {canAddSessionSet(session, item) && (
        <Button
          variant="outline"
          label={f.extraSet}
          onPress={() => {
            command(
              { type: "add_set", exerciseId: item.exercise.id },
              Date.now() + item.restSec * 1000,
            );
            go(session.id, "descanso");
          }}
        />
      )}
    </Screen>
  );
}
export function Swap() {
  const active = useActive();
  const [replacement, set] = useState("");
  const [confirmSkip, setConfirmSkip] = useState<string>();
  if (!active) return <NoWorkout />;
  const { session } = active;
  const item = nextExercise(session);
  if (!item) return <NoWorkout />;
  const logged = session.entries.some(
    (entry) => entry.exerciseId === item.exercise.id,
  );
  const options = logged
    ? []
    : availableSwaps(session, item.exercise.id, active.profile);
  return (
    <Screen
      header={<Header back={() => go(session.id)}>{f.swapTitle}</Header>}
      footer={
        options.length ? (
          <Button
            label={f.swapToday}
            disabled={!replacement}
            onPress={() => {
              command({
                type: "swap_exercise",
                exerciseId: item.exercise.id,
                replacementId: replacement,
              });
              go(session.id);
            }}
          />
        ) : undefined
      }
    >
      <Display>{f.whySwap}</Display>
      <Label>{f.sameMuscle}</Label>
      {options.length ? (
        options.map((ex) => (
          <Option
            key={ex.id}
            icon={Dumbbell}
            title={exerciseName(locale, ex)}
            description={muscleName(locale, ex.muscle)}
            selected={ex.id === replacement}
            onPress={() => set(ex.id)}
          />
        ))
      ) : (
        <Text tone="muted">{logged ? f.alreadyLogged : f.noSwaps}</Text>
      )}
      <Button
        variant="ghost"
        label={
          confirmSkip === item.exercise.id ? f.confirmSkip : f.skipExercise
        }
        onPress={() => {
          if (confirmSkip !== item.exercise.id) {
            setConfirmSkip(item.exercise.id);
            return;
          }
          command({ type: "skip_exercise", exerciseId: item.exercise.id });
          go(session.id);
        }}
      />
    </Screen>
  );
}
/** Big green check that springs in, with a success buzz (once per workout). */
function DoneBadge({ sessionId }: { sessionId: string }) {
  const c = useColors();
  const scale = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    haptic.success();
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [scale, sessionId]);
  return (
    <Animated.View
      style={{
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: c.success,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale }],
      }}
    >
      <Icon glyph={Check} tone="onPrimary" size={34} />
    </Animated.View>
  );
}
export function Summary() {
  const active = useActive();
  const history = workouts((s) => s.history);
  const ai = useWorkoutSummary(
    active?.session.id,
    features.workoutSummary &&
      Boolean(active?.session.completedAt && !active.queue.length),
  );
  if (!active?.session.completedAt) return <NoWorkout />;
  const { session } = active;
  const cardio = cardioTotals(session);
  const share = () =>
    router.push({
      pathname: "/editor-story",
      params: { sessionId: session.id },
    });
  return (
    <View style={fill}>
      <Screen
        header={<Header back={() => router.replace("/hoje")} />}
        footer={
          <>
            <Button label={f.share} onPress={share} />
            <Button
              label={f.done}
              variant="outline"
              onPress={() => router.replace("/hoje")}
            />
          </>
        }
      >
        <DoneBadge sessionId={session.id} />
        <Label tone="success">
          {format(f.completed, { label: session.day.label })}
        </Label>
        <Display>
          {format(f.onTrack, { focus: contentText(locale, session.day.focus) })}
        </Display>
        <View style={{ ...row, alignItems: "stretch" }}>
          {[
            [
              f.time,
              String(
                Math.max(
                  1,
                  Math.round(
                    (Date.parse(session.completedAt ?? session.startedAt) -
                      Date.parse(session.startedAt)) /
                      60000,
                  ),
                ),
              ),
              "min",
            ],
            ...(session.entries.length || !cardio.minutes
              ? [
                  [f.volume, kg(sessionVolume(session)), "kg"],
                  [f.sets, String(session.entries.length), ""],
                ]
              : [
                  [copy.hybrid.cardioStat, String(cardio.minutes), "min"],
                  [
                    copy.hybrid.distanceStat,
                    cardio.km ? kg(cardio.km) : "—",
                    cardio.km ? "km" : "",
                  ],
                ]),
          ].map(([title, value, unit]) => (
            <Card style={{ flex: 1, flexBasis: 0, gap: 2 }} key={title}>
              <Text size={12} tone="muted" numberOfLines={1}>
                {title}
              </Text>
              <Display
                size={28}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {value}
              </Display>
              <Text size={12} tone="muted">
                {unit || " "}
              </Text>
            </Card>
          ))}
        </View>
        <Card callout>
          <Label tone="accent">{f.summary}</Label>
          <Text>
            {!session.entries.length
              ? format(copy.hybrid.blocksBody, {
                  count: Object.keys(session.blockLogs ?? {}).length,
                })
              : format(f.summaryBody, {
                  sets: session.entries.length,
                  exercises: new Set(
                    session.entries.map((entry) => entry.exerciseId),
                  ).size,
                })}
          </Text>
          {!features.workoutSummary ? null : ai.query.data?.status ===
            "ready" ? (
            <>
              <Label tone="accent">{f.aiSummary}</Label>
              <Text weight="semibold">{ai.query.data.headline}</Text>
              <Text>{ai.query.data.body}</Text>
            </>
          ) : (
            ai.enabled &&
            session.entries.length > 0 && (
              <>
                <Text tone="muted" size={12}>
                  {f.aiConsent}
                </Text>
                <Button
                  variant="outline"
                  label={
                    ai.request.isPending ||
                    ai.query.data?.status === "processing"
                      ? f.generating
                      : f.generate
                  }
                  disabled={
                    ai.request.isPending ||
                    ai.query.data?.status === "processing"
                  }
                  onPress={() => ai.request.mutate()}
                />
                {(ai.request.isError ||
                  ai.request.data?.status === "fallback") && (
                  <Text tone="muted" size={12}>
                    {f.aiUnavailable}
                  </Text>
                )}
              </>
            )
          )}
          {Boolean(active.queue.length) && (
            <Text tone="muted">{f.pendingSync}</Text>
          )}
        </Card>
        {session.day.blocks?.map((block) => {
          const log = session.blockLogs?.[block.id];
          return log ? (
            <Card key={block.id} style={row}>
              <Text weight="semibold" style={fill}>
                {blockTitle(block)}
              </Text>
              <Text size={12} tone="muted">
                {format(copy.hybrid.logged, {
                  minutes: log.minutes,
                  rpe: log.rpe,
                })}
                {log.distanceKm ? ` · ${kg(log.distanceKm)} km` : ""}
              </Text>
            </Card>
          ) : null;
        })}
        {sessionRecords(session, history).map((record) => (
          <ListLink
            key={record.exercise.id}
            title={format(f.record, {
              name: exerciseName(locale, record.exercise),
            })}
            subtitle={`${kg(record.entry.loadKg)} kg × ${record.entry.reps}`}
            onPress={() =>
              router.push({
                pathname: "/treino/[sessionId]/recorde",
                params: {
                  sessionId: session.id,
                  exerciseId: record.exercise.id,
                },
              })
            }
          />
        ))}
        {recordMetrics(session, history)
          .filter((item) => item.metric !== "heaviest")
          .map((item) => {
            const exercise = session.day.exercises.find(
              ({ exercise }) => exercise.id === item.exerciseId,
            )?.exercise;
            const title =
              item.metric === "e1rm"
                ? f.e1rm
                : item.metric === "reps_at_load"
                  ? format(f.repsAt, { kg: kg(item.loadKg ?? 0) })
                  : f.exerciseVolume;
            const unit = item.metric === "reps_at_load" ? "reps" : "kg";
            return (
              <View
                key={`${item.exerciseId}:${item.metric}:${item.loadKg ?? 0}`}
                style={row}
              >
                <Text style={fill}>
                  {exercise ? exerciseName(locale, exercise) : ""} · {title}
                </Text>
                <Text tone="success">
                  {kg(item.value)} {unit}
                </Text>
              </View>
            );
          })}
        {session.day.exercises.map(({ exercise }) => {
          const entries = session.entries.filter(
            (entry) => entry.exerciseId === exercise.id,
          );
          return entries.length ? (
            <View key={exercise.id} style={row}>
              <Text style={fill}>{exerciseName(locale, exercise)}</Text>
              <Text tone="muted">
                {format(f.setsCount, { count: entries.length })}
              </Text>
            </View>
          ) : null;
        })}
      </Screen>
      <Celebration />
    </View>
  );
}
const reasons: Record<Prescription["ruleId"], string> = copy.session.reasons;
export function Rationale() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const active = workouts((s) => s.active);
  const history = workouts((s) => s.history);
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const cycle = planCycle(program, history);
  const base = program?.days[cycle.index];
  const week = cycle.week;
  const current = (
    active && !active.session.completedAt && !active.session.abandonedAt
      ? active.session.day
      : base &&
        prescribeWithRecovery(
          base,
          history,
          profile?.plates ?? [],
          week === program?.deloadWeek,
          profile?.equipment,
        )
  )?.exercises.find((entry) => entry.exercise.id === exerciseId);
  return (
    <Screen
      header={<Header back={() => router.back()}>{f.whyWeight}</Header>}
      footer={<Button label={f.understood} onPress={() => router.back()} />}
    >
      <Label tone="accent">{e.suggestion}</Label>
      {current ? (
        <>
          <Display>{exerciseName(locale, current.exercise)}</Display>
          {isTimed(current.exercise.id) ? (
            <NumberWithUnit value={String(current.reps)} unit="s" />
          ) : (
            <NumberWithUnit
              value={kg(current.loadKg)}
              unit={`kg × ${current.reps}`}
            />
          )}
          <Card>
            <Text weight="semibold">
              {current.ruleId === "first_session"
                ? f.firstSession
                : f.progression}
            </Text>
            <Text tone="muted">{reasons[current.ruleId]}</Text>
          </Card>
          <ListLink
            title={f.methodology}
            onPress={() => router.push("/ciencia")}
          />
        </>
      ) : (
        <Text tone="muted">{f.unavailable}</Text>
      )}
    </Screen>
  );
}
export function PlateCalculator() {
  const { load } = useLocalSearchParams<{ load: string }>();
  const inventory = onboarding((s) => s.profile?.plates) ?? [];
  const [bar, setBar] = useState(20);
  const target = Number(load);
  const result = plates(Number.isFinite(target) ? target : bar, inventory, bar);
  return (
    <Screen header={<Header back={() => router.back()}>{f.plateTitle}</Header>}>
      <NumberWithUnit value={kg(result.loadKg)} unit={f.total} />
      <Card>
        <Label>{f.perSide}</Label>
        <View style={{ ...row, justifyContent: "center", minHeight: 100 }}>
          <Display size={30}>
            {result.perSide.length
              ? result.perSide.map(kg).join(" + ")
              : f.emptyBar}
          </Display>
        </View>
      </Card>
      <Label>{f.yourPlates}</Label>
      <Text tone="muted">
        {inventory.length ? inventory.map(kg).join(" · ") : f.noPlates}
      </Text>
      <View style={row}>
        {[20, 15].map((n) => (
          <Chip
            key={n}
            label={format(f.bar, { kg: n })}
            selected={bar === n}
            onPress={() => setBar(n)}
          />
        ))}
      </View>
    </Screen>
  );
}
