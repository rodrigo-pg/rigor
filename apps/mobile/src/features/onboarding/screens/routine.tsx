import { makeProgram } from "@rigor/domain";
import { needsLightDay } from "@rigor/domain/hybrid";
import {
  type CardioType,
  cardioTypes,
  type FocusArea,
  focusAreas,
  type Modality,
  modalities,
  type OnboardingInput,
} from "@rigor/shared-types";
import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Dumbbell,
  HeartPulse,
  PersonStanding,
  StretchHorizontal,
} from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Chip,
  Display,
  Header,
  Label,
  Option,
  row,
  Screen,
  Text,
} from "../../../ui";
import { workouts } from "../../workout";
import { onboarding } from "../store";

const h = copy.hybrid;
const o = copy.onboarding;
const icons = {
  strength: Dumbbell,
  calisthenics: PersonStanding,
  cardio: HeartPulse,
  mobility: StretchHorizontal,
} as const;
const chips = { ...row, gap: 6, flexWrap: "wrap" } as const;
export type Routine = {
  modalities: Modality[];
  priority?: Modality;
  cardio?: CardioType;
  focus?: FocusArea[];
};
/** Modalities, priority and cardio type (onboarding and Profile). */
export function RoutinePicker({
  value,
  onChange,
}: {
  value: Routine;
  onChange: (next: Routine) => void;
}) {
  const chosen = value.modalities;
  const priority =
    value.priority && chosen.includes(value.priority)
      ? value.priority
      : chosen[0];
  return (
    <>
      {modalities.map((item) => (
        <Option
          key={item}
          check
          icon={icons[item]}
          title={h.modalities[item]}
          description={h.modalityHints[item]}
          selected={chosen.includes(item)}
          onPress={() => {
            const next = chosen.includes(item)
              ? chosen.filter((entry) => entry !== item)
              : [...chosen, item];
            onChange({
              ...value,
              modalities: modalities.filter((entry) => next.includes(entry)),
              priority:
                priority && next.includes(priority) ? priority : next[0],
            });
          }}
        />
      ))}
      {chosen.length > 1 && (
        <>
          <Label>{h.priority}</Label>
          <Text size={13} tone="muted">
            {h.priorityHint}
          </Text>
          <View style={chips}>
            {chosen.map((item) => (
              <Chip
                key={item}
                label={h.modalities[item]}
                selected={priority === item}
                onPress={() => onChange({ ...value, priority: item })}
              />
            ))}
          </View>
        </>
      )}
      {/* "Foco extra": up to two areas, none = balanced plan. */}
      {(chosen.includes("strength") || chosen.includes("calisthenics")) && (
        <>
          <Label>{h.focusTitle}</Label>
          <Text size={13} tone="muted">
            {h.focusHint}
          </Text>
          <View style={chips}>
            {focusAreas.map((item) => {
              const focus = value.focus ?? [];
              const selected = focus.includes(item);
              return (
                <Chip
                  key={item}
                  label={h.focusAreas[item]}
                  selected={selected}
                  onPress={() => {
                    if (!selected && focus.length >= 2) return;
                    onChange({
                      ...value,
                      focus: selected
                        ? focus.filter((entry) => entry !== item)
                        : [...focus, item],
                    });
                  }}
                />
              );
            })}
          </View>
        </>
      )}
      {chosen.includes("cardio") && (
        <>
          <Label>{h.cardioType}</Label>
          <View style={chips}>
            {cardioTypes.map((item) => (
              <Chip
                key={item}
                label={h.cardioTypes[item]}
                selected={(value.cardio ?? "run") === item}
                onPress={() => onChange({ ...value, cardio: item })}
              />
            ))}
          </View>
        </>
      )}
    </>
  );
}
/** Profile › Rotina de treino: change modalities and rebuild the week. */
export function RoutineSettings() {
  const profile = onboarding((s) => s.profile);
  const busy = workouts((s) =>
    Boolean(
      s.active &&
        !s.active.session.completedAt &&
        !s.active.session.abandonedAt,
    ),
  );
  const [routine, setRoutine] = useState<Routine>({
    modalities: profile?.modalities ?? ["strength"],
    priority: profile?.priority,
    cardio: profile?.cardio,
    focus: profile?.focus ?? [],
  });
  // Days and session length change here too, without redoing the onboarding.
  const [days, setDays] = useState<number[]>(profile?.days ?? []);
  const [durationMin, setDuration] = useState(profile?.durationMin ?? 60);
  const lightDay = needsLightDay(
    days.length,
    profile?.experience,
    routine.modalities,
  );
  const fewDays = days.length < 2;
  const save = useMutation({
    mutationFn: async () => {
      if (!profile) throw new Error();
      const changes = { ...routine, days, durationMin };
      const next: OnboardingInput = { ...profile, ...changes };
      if (!backendEnabled) return { program: makeProgram(next), profile: next };
      const result = await api.v1.program.routine.put(changes);
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      const { profile: saved, ...program } = result.data;
      return { program, profile: saved };
    },
    onSuccess: ({ program, profile: saved }) => {
      onboarding.setState({
        program,
        profile: saved,
        planStartedAt: new Date().toISOString(),
      });
      router.back();
    },
  });
  return (
    <Screen
      header={<Header back={() => router.back()}>{h.settingsTitle}</Header>}
      footer={
        <>
          {(save.isError || busy || lightDay || fewDays) && (
            <Text tone="warning" accessibilityRole="alert">
              {busy
                ? h.finishFirst
                : fewDays
                  ? h.fewDays
                  : lightDay
                    ? h.lightDay
                    : h.saveFailed}
            </Text>
          )}
          <Button
            label={save.isPending ? h.saving : h.save}
            disabled={
              !routine.modalities.length ||
              lightDay ||
              fewDays ||
              save.isPending ||
              busy
            }
            onPress={() => save.mutate()}
          />
        </>
      }
    >
      <Display>{copy.onboarding.titles[4]}</Display>
      <Text tone="muted">{h.settingsHint}</Text>
      <Label>{o.whichDays}</Label>
      <View style={chips}>
        {o.days.map((day, i) => (
          <Chip
            key={day}
            label={`${day.slice(0, 3)}.`}
            circle
            selected={days.includes(i + 1)}
            onPress={() =>
              setDays(
                days.includes(i + 1)
                  ? days.filter((item) => item !== i + 1)
                  : [...days, i + 1].sort((a, b) => a - b),
              )
            }
          />
        ))}
      </View>
      <Label>{o.duration}</Label>
      <View style={chips}>
        {[30, 45, 60, 75, 90].map((n) => (
          <Chip
            key={n}
            label={`${n} min`}
            selected={durationMin === n}
            onPress={() => setDuration(n)}
          />
        ))}
      </View>
      <RoutinePicker value={routine} onChange={setRoutine} />
    </Screen>
  );
}
