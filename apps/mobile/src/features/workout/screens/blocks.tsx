import {
  blockPhases,
  loggedMinutes,
  type Phase,
  phaseAt,
  phaseStart,
  phasesTotal,
} from "@rigor/domain/guided";
import { mobilityLibrary } from "@rigor/domain/mobility";
import { exerciseName, exerciseStep, format } from "@rigor/i18n";
import type { Block, Session } from "@rigor/shared-types";
import { useAudioPlayer } from "expo-audio";
import {
  Check,
  Dumbbell,
  HeartPulse,
  PenLine,
  SkipForward,
  StretchHorizontal,
  Timer,
} from "lucide-react-native";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { haptic } from "../../../lib/haptics";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Icon,
  Label,
  ProgressBar,
  row,
  Text,
  useColors,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { type Cue, cancelBlockCues, scheduleBlockCues } from "../block-cues";
import {
  command,
  nextExercise,
  setFocus,
  timerPosition,
  timerSeconds,
  updateTimer,
  workouts,
} from "../store";

const h = copy.hybrid;
const item = (id: string) => mobilityLibrary.find((entry) => entry.id === id);
/** Title of a block, e.g. "Cardio leve · Corrida" or "Mobilidade". */
export function blockTitle(block: Block) {
  return block.kind === "mobility"
    ? h.mobility
    : format(
        block.intensity === "intervals" ? h.cardioIntervals : h.cardioEasy,
        { type: h.cardioTypes[block.cardio] },
      );
}
/** One-line guidance for a block. */
export function blockHint(block: Block) {
  return block.kind === "mobility"
    ? format(h.mobilityHint, { count: block.items.length })
    : block.intensity === "intervals"
      ? format(h.intervalsHint, { rounds: block.rounds ?? 6 })
      : h.easyHint;
}
const holdText = (id: string) => {
  const entry = item(id);
  if (!entry) return "";
  return format(entry.sides === 2 ? h.holdSides : h.hold, {
    seconds: entry.holdSec,
  });
};
/** Summary card for a cardio or mobility block (Today, plan preview). */
export function BlockCard({
  block,
  done,
}: {
  block: Block;
  done?: { minutes: number };
}) {
  const names = block.kind === "mobility" ? block.items : [];
  const [open, setOpen] = useState(false);
  const c = useColors();
  return (
    <Card>
      <View style={row}>
        <Icon
          glyph={block.kind === "mobility" ? StretchHorizontal : HeartPulse}
          tone={block.kind === "mobility" ? "ice" : "accent"}
        />
        <Text weight="semibold" style={fill}>
          {blockTitle(block)}
        </Text>
        <Text size={12} tone={done ? "success" : "muted"}>
          {done
            ? format(h.done, { minutes: done.minutes })
            : format(h.minutes, { minutes: block.minutes })}
        </Text>
      </View>
      <Text size={12} tone="muted">
        {blockHint(block)}
      </Text>
      {/* Positions as a short list (name · hold time); the rest folds. */}
      {names.length > 0 && (
        <View style={{ gap: 0 }}>
          {(open ? names : names.slice(0, 3)).map((id, index) => {
            const entry = item(id);
            return (
              <View
                key={id}
                style={{
                  ...row,
                  minHeight: 34,
                  borderTopWidth: index ? 1 : 0,
                  borderTopColor: c.border,
                }}
              >
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: c.ice,
                  }}
                />
                <Text size={13} style={fill} numberOfLines={1}>
                  {entry ? exerciseName(locale, entry) : id}
                </Text>
                <Text size={12} tone="muted">
                  {holdText(id)}
                </Text>
              </View>
            );
          })}
          {names.length > 3 && (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setOpen(!open)}
              style={({ pressed }) => ({
                paddingTop: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text size={13} weight="semibold" tone="accent">
                {open
                  ? h.showLess
                  : format(h.showMore, { count: names.length - 3 })}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </Card>
  );
}
const equal = { minHeight: 56 } as const;
const clock = (seconds: number) => {
  const value = Math.max(0, Math.round(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
};
function phaseLabel(phase: Phase | undefined) {
  if (!phase) return h.allDone;
  if ("itemId" in phase) {
    const entry = item(phase.itemId);
    return entry ? exerciseName(locale, entry) : phase.itemId;
  }
  if ("round" in phase)
    return format(phase.kind === "work" ? h.work : h.recover, {
      round: phase.round,
      rounds: phase.rounds,
    });
  return phase.kind === "steady"
    ? h.steady
    : phase.kind === "warmup"
      ? h.warmup
      : h.cooldown;
}
/**
 * Steps of the workout (strength, cardio, mobility). Any pending step can be
 * done now; the plan only suggests the order.
 */
export function StageBar({ session }: { session: Session }) {
  const c = useColors();
  const focus = workouts((s) => s.active?.focus);
  const blocks = session.day.blocks ?? [];
  const lifting = session.day.exercises.length > 0;
  if (!blocks.length || (!lifting && blocks.length < 2)) return null;
  const liftingLeft = Boolean(nextExercise(session));
  const pendingBlock = blocks.find(
    (block) =>
      !session.blockLogs?.[block.id] && !session.skipped?.includes(block.id),
  );
  const steps = [
    ...(lifting
      ? [
          {
            id: "lifting",
            label: h.lifting,
            glyph: Dumbbell,
            done: !liftingLeft,
            skipped: false,
          },
        ]
      : []),
    ...blocks.map((block) => ({
      id: block.id,
      label: block.kind === "mobility" ? h.mobility : h.cardioStat,
      glyph: block.kind === "mobility" ? StretchHorizontal : HeartPulse,
      done: Boolean(session.blockLogs?.[block.id]),
      skipped: Boolean(session.skipped?.includes(block.id)),
    })),
  ];
  const current =
    focus &&
    steps.some((step) => step.id === focus && !step.done && !step.skipped)
      ? focus
      : liftingLeft
        ? "lifting"
        : pendingBlock?.id;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={h.stages}
      style={{ ...row, gap: 8 }}
    >
      {steps.map((step) => {
        const selected = step.id === current;
        const closed = step.done || step.skipped;
        return (
          <Pressable
            key={step.id}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: closed }}
            accessibilityLabel={step.label}
            disabled={closed}
            onPress={() => setFocus(step.id)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              borderRadius: 22,
              borderWidth: selected ? 1.5 : 1,
              borderColor: selected ? c.primary : c.border,
              backgroundColor: selected ? c.dangerSurface : c.surface,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingHorizontal: 8,
              opacity: pressed ? 0.7 : step.skipped ? 0.45 : 1,
            })}
          >
            <Icon
              glyph={step.done ? Check : step.glyph}
              size={16}
              tone={step.done ? "success" : selected ? "accent" : "muted"}
            />
            <Text
              size={12}
              weight="semibold"
              numberOfLines={1}
              tone={selected ? "accent" : step.done ? "success" : "text"}
            >
              {step.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
/**
 * Step for a cardio or mobility block: a guided timer (steady, intervals or
 * position by position) and then the log (time, optional distance, RPE).
 */
export function BlockStep({
  session,
  block,
  header,
}: {
  session: Session;
  block: Block;
  header: (footer: ReactNode, body: ReactNode) => ReactNode;
}) {
  const stored = workouts((s) => s.active?.blockTimer);
  const timer = stored?.blockId === block.id ? stored : undefined;
  const running = Boolean(timer?.startedAt);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [running]);
  // Real time is what gets logged; the position also counts skipped phases.
  const elapsed = timerSeconds(timer, now);
  const position = timerPosition(timer, now);
  const phases = blockPhases(block);
  const total = phasesTotal(phases);
  const at = phaseAt(phases, position);
  const mobility = block.kind === "mobility";
  const [form, setForm] = useState(false);
  const [minutes, setMinutes] = useState(String(block.minutes));
  const [distance, setDistance] = useState("");
  const [rpe, setRpe] = useState(
    mobility ? 3 : block.intensity === "intervals" ? 8 : 5,
  );
  const [error, setError] = useState("");
  const beep = useAudioPlayer(require("../../../../assets/beep.wav"));
  // Cue (vibration + short beep) when a phase starts or the goal is reached.
  const cue = useRef({ index: at.index, goal: position >= total });
  useEffect(() => {
    const goal = position >= total;
    const changed =
      running &&
      ((phases.length > 1 && at.index !== cue.current.index) ||
        (goal && !cue.current.goal));
    cue.current = { index: at.index, goal };
    if (!changed) return;
    haptic.success();
    try {
      beep.seekTo(0);
      beep.play();
    } catch {
      // Sound is a nice-to-have; vibration already went out.
    }
  }, [at.index, position, total, running, phases.length, beep]);
  // Notifications for the coming phase changes (screen locked or app away).
  const offset = timer?.offsetMs;
  const startedAt = timer?.startedAt;
  // Reschedules only when the timer starts, pauses or jumps.
  useEffect(() => {
    if (!startedAt) {
      void cancelBlockCues();
      return;
    }
    const base = Date.now() - position * 1000;
    const cues: Cue[] = [];
    if (phases.length === 1 && phases[0]?.kind === "steady") {
      cues.push({
        at: base + total * 1000,
        body: format(h.goalCue, { minutes: block.minutes }),
      });
    } else {
      for (let index = at.index + 1; index < phases.length; index++) {
        const phase = phases[index];
        if (!phase) continue;
        cues.push({
          at: base + phaseStart(phases, index) * 1000,
          body:
            phase.kind === "switch"
              ? h.switchSide
              : phase.kind === "hold" && phase.side === 2
                ? `${phaseLabel(phase)} · ${format(h.side, { side: 2 })}`
                : phaseLabel(phase),
        });
      }
      cues.push({ at: base + total * 1000, body: h.allDone });
    }
    void scheduleBlockCues(blockTitle(block), cues);
  }, [startedAt, offset, block.id]);
  const log = (time: number, effort: number, km?: number) => {
    void cancelBlockCues();
    try {
      command({
        type: "log_block",
        blockId: block.id,
        minutes: time,
        rpe: effort,
        ...(km !== undefined ? { distanceKm: km } : {}),
      });
      setFocus(undefined);
      setError("");
    } catch {
      setError(h.invalid);
    }
  };
  // Mobility logs itself when the last position ends.
  const logged = useRef(false);
  useEffect(() => {
    if (!mobility || !at.done || !running || logged.current) return;
    logged.current = true;
    updateTimer(block.id, "pause");
    log(loggedMinutes(elapsed), 3);
  });
  const save = () => {
    const time = decimal(minutes);
    const km = distance.trim() ? decimal(distance) : undefined;
    if (
      !Number.isInteger(time) ||
      time < 1 ||
      time > 300 ||
      (km !== undefined && !(km > 0 && km <= 300))
    ) {
      setError(h.invalid);
      return;
    }
    log(time, rpe, km);
  };
  const openForm = () => {
    if (timer) {
      updateTimer(block.id, "pause");
      setMinutes(String(loggedMinutes(timerSeconds(timer))));
    }
    setForm(true);
  };
  const skip = (
    <Button
      label={h.skip}
      variant="outline"
      icon={SkipForward}
      onPress={() => {
        try {
          void cancelBlockCues();
          command({ type: "skip_block", blockId: block.id });
          setFocus(undefined);
        } catch {
          setError(h.invalid);
        }
      }}
    />
  );
  const alert = error ? (
    <Text tone="warning" accessibilityRole="alert">
      {error}
    </Text>
  ) : null;
  const footer =
    form && !mobility ? (
      <>
        {alert}
        <View style={{ ...row, gap: 10 }}>
          <View style={fill}>
            <Button
              label={h.timerShort}
              variant="outline"
              icon={Timer}
              style={equal}
              onPress={() => setForm(false)}
            />
          </View>
          <View style={fill}>
            <Button label={h.saveShort} style={equal} onPress={save} />
          </View>
        </View>
      </>
    ) : (
      <>
        {alert}
        {/* Side-by-side buttons share one height and short labels. */}
        <View style={{ ...row, gap: 10 }}>
          <View style={fill}>
            <Button
              label={!timer ? h.start : running ? h.pause : h.resume}
              variant={running ? "outline" : "primary"}
              style={equal}
              onPress={() => updateTimer(block.id, running ? "pause" : "start")}
            />
          </View>
          {timer && (
            <View style={fill}>
              <Button
                label={mobility ? h.finishShort : h.finishTimer}
                variant={running ? "primary" : "outline"}
                style={equal}
                onPress={() => {
                  if (!mobility) return openForm();
                  updateTimer(block.id, "pause");
                  log(loggedMinutes(elapsed || block.minutes * 60), 3);
                }}
              />
            </View>
          )}
        </View>
        {/* Before starting: the other ways out share one line. */}
        {!timer && (
          <View style={{ ...row, gap: 10 }}>
            <View style={fill}>
              <Button
                label={mobility ? h.finishShort : h.noTimer}
                variant="outline"
                icon={mobility ? Check : PenLine}
                onPress={() =>
                  mobility ? log(block.minutes, 3) : setForm(true)
                }
              />
            </View>
            <View style={fill}>{skip}</View>
          </View>
        )}
      </>
    );
  const phase = at.phase;
  const next = phases[at.index + 1];
  const steady = phase?.kind === "steady";
  const guided = (
    <Card>
      {!steady && (
        <Label tone={mobility ? "ice" : "accent"}>
          {mobility && phase?.kind === "hold"
            ? [
                format(h.position, { index: phase.index, total: phase.total }),
                ...(phase.side ? [format(h.side, { side: phase.side })] : []),
              ].join(" · ")
            : mobility && phase?.kind === "switch"
              ? h.switchSide
              : phaseLabel(phase)}
        </Label>
      )}
      {mobility && phase && (
        <Text size={18} weight="semibold">
          {phaseLabel(phase)}
        </Text>
      )}
      <View style={{ alignItems: "center", paddingVertical: 8 }}>
        <Display size={72} accessibilityRole="timer">
          {steady ? clock(elapsed) : clock(at.done ? 0 : at.remaining)}
        </Display>
        <Text tone="muted">
          {steady
            ? format(h.goal, { time: clock(total) })
            : format(h.total, { time: clock(elapsed) })}
        </Text>
      </View>
      <ProgressBar
        progress={Math.min(1, position / Math.max(1, total))}
        tone={mobility ? "ice" : "primary"}
      />
      {steady && position >= total && (
        <Text tone="success">{h.goalReached}</Text>
      )}
      {!steady && next && (
        <Text size={13} tone="muted">
          {format(mobility ? h.nextPosition : h.upNext, {
            name:
              mobility && next.kind === "switch"
                ? h.switchSide
                : phaseLabel(next),
          })}
        </Text>
      )}
      {!steady && timer && !at.done && (
        <Button
          label={mobility ? h.skipPosition : h.skipPhase}
          variant="ghost"
          onPress={() =>
            updateTimer(block.id, {
              // Mobility jumps to the next hold (skipping the switch pause).
              seek: phaseStart(
                phases,
                mobility
                  ? (() => {
                      const after = phases.findIndex(
                        (entry, index) =>
                          index > at.index && entry.kind === "hold",
                      );
                      return after < 0 ? phases.length : after;
                    })()
                  : at.index + 1,
              ),
            })
          }
        />
      )}
    </Card>
  );
  const current =
    mobility && phase && phase.kind !== "steady" && "itemId" in phase
      ? phase.itemId
      : undefined;
  const body = (
    <>
      <StageBar session={session} />
      <Display>{blockTitle(block)}</Display>
      <Text tone="muted">
        {format(h.minutes, { minutes: block.minutes })} · {blockHint(block)}
      </Text>
      {!(form && !mobility) && guided}
      {mobility &&
        block.items.map((id, index) => {
          const entry = item(id);
          if (!entry) return null;
          const active = id === current;
          return (
            <Card key={id} tone={active ? "dangerSurface" : "surface"}>
              <View style={row}>
                <Display size={22} tone="ice">
                  {index + 1}
                </Display>
                <Text weight="semibold" style={fill}>
                  {exerciseName(locale, entry)}
                </Text>
                <Text size={12} tone="muted">
                  {holdText(id)}
                </Text>
              </View>
              {(active || !timer) &&
                entry.steps.map((step) => (
                  <Text key={step} size={13} tone="muted">
                    {exerciseStep(locale, step)}
                  </Text>
                ))}
            </Card>
          );
        })}
      {form && !mobility && (
        <Card>
          <View style={{ ...row, alignItems: "flex-start" }}>
            <View style={fill}>
              <Field
                label={h.time}
                unit="min"
                keyboardType="number-pad"
                value={minutes}
                onChangeText={setMinutes}
                maxLength={3}
              />
            </View>
            <View style={fill}>
              <Field
                label={h.distance}
                unit="km"
                keyboardType="decimal-pad"
                value={distance}
                onChangeText={setDistance}
                maxLength={6}
              />
            </View>
          </View>
          <Label>{h.rpe}</Label>
          {[
            [1, 2, 3, 4, 5],
            [6, 7, 8, 9, 10],
          ].map((line) => (
            <View key={line[0]} style={{ ...row, gap: 6 }}>
              {line.map((value) => (
                <View key={value} style={{ flex: 1, flexBasis: 0 }}>
                  <Chip
                    label={String(value)}
                    selected={rpe === value}
                    onPress={() => setRpe(value)}
                  />
                </View>
              ))}
            </View>
          ))}
          <Text size={12} tone="muted">
            {h.rpeHint}
          </Text>
        </Card>
      )}
    </>
  );
  return header(footer, body);
}
