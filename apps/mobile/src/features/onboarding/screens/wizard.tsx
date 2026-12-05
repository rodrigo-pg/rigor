import { e1rm, kg, plateSizes } from "@rigor/domain";
import { format } from "@rigor/i18n";
import {
  equipment,
  experiences,
  goals,
  lifts,
  presets,
  regions,
  triggers,
} from "@rigor/shared-types";
import { router } from "expo-router";
import {
  ArrowUp,
  Bell,
  Camera,
  Dumbbell,
  Heart,
  House,
  Lock,
  Target,
  Watch,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { z } from "zod";
import { track } from "../../../lib/analytics";
import { copy } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Icon,
  Label,
  Option,
  ProgressSegments,
  row,
  Screen,
  Symbol,
  Text,
  Toggle,
} from "../../../ui";
import { useStartOnboarding } from "../api";
import { decimal, onboarding, steps } from "../store";

const t = copy.onboarding;
export const goalNames = t.goals;
export const experienceNames = t.experiences;
export const dayNames = t.days;
const regionName = (region: (typeof regions)[number]) =>
  t.regions[regions.indexOf(region)] ?? region;
const defaultDays: Record<number, number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};
const bodySchema = z.object({
  age: z.number().int().min(16).max(100),
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(25).max(400),
  sex: z.enum(["male", "female", "other"]),
});
const toggle = <T,>(items: T[], item: T): T[] =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
const chips = { ...row, gap: 6, flexWrap: "wrap" } as const;

export function Welcome() {
  const start = useStartOnboarding();
  const { width } = useWindowDimensions();
  const size = Math.min(76, (width - 48) * 0.222);
  return (
    <Screen
      bodyStyle={{
        paddingTop: 60,
        paddingHorizontal: 24,
        paddingBottom: 32,
        gap: 24,
      }}
    >
      <Symbol width={56} />
      <View style={{ paddingVertical: 5 }}>
        <Display size={size} lineHeight={Math.round(size * 0.9)}>
          {copy.welcome.title}
        </Display>
        <Display size={size} lineHeight={Math.round(size * 0.9)} tone="primary">
          {copy.welcome.punchline}
        </Display>
      </View>
      <Text size={17} tone="muted">
        {copy.welcome.description}
      </Text>
      <View style={{ flexGrow: 1, minHeight: 40 }} />
      <Card
        tone="dangerSurface"
        style={{ paddingVertical: 18, paddingHorizontal: 20, gap: 6 }}
      >
        <Label tone="accent">{copy.welcome.preview}</Label>
        <View style={{ ...row, alignItems: "baseline" }}>
          <Display size={52}>65</Display>
          <Text tone="muted">kg ×</Text>
          <Display size={52}>8</Display>
        </View>
        <Text size={13} tone="muted">
          {copy.welcome.note}
        </Text>
      </Card>
      <View style={{ gap: 8 }}>
        {start.isError && (
          <Text tone="warning" accessibilityRole="alert">
            {t.startFailed}
          </Text>
        )}
        <Button
          label={
            start.isPending
              ? t.starting
              : start.isError
                ? copy.retry
                : copy.start
          }
          disabled={start.isPending}
          onPress={() =>
            start.mutate(undefined, {
              onSuccess: () => {
                onboarding.setState({ started: true });
                router.push("/objetivo");
              },
            })
          }
        />
        <Button
          label={copy.login}
          variant="outline"
          onPress={() => router.push("/entrar")}
        />
      </View>
    </Screen>
  );
}

export function Wizard({ index }: { index: number }) {
  const { draft, patch, preset, mark } = onboarding();
  const [error, setError] = useState("");
  const [more, showMore] = useState(false);
  const [liftText, setLiftText] = useState<Record<string, string>>({});
  const [activeRegion, setActiveRegion] = useState<(typeof regions)[number]>();
  const next = (skip = false) => {
    if (index === 0 && !draft.goal) return setError(t.errors.goal);
    if (index === 1 && !draft.experience) return setError(t.errors.experience);
    if (
      index === 2 &&
      !bodySchema.safeParse({
        ...draft,
        age: decimal(draft.age),
        heightCm: decimal(draft.heightCm),
        weightKg: decimal(draft.weightKg),
      }).success
    )
      return setError(t.errors.body);
    if (index === 3 && draft.days.length !== draft.daysPerWeek)
      return setError(format(t.errors.days, { count: draft.daysPerWeek }));
    if (
      index === 6 &&
      draft.injuries.some((injury) => injury.triggers.length === 0) &&
      !skip
    )
      return setError(t.errors.injuries);
    if (index === 6 && skip) patch({ injuries: [] });
    if (index === 7) {
      const valid = Object.fromEntries(
        lifts.flatMap((lift) => {
          const base = draft.lifts[lift];
          const loadKg = decimal(
            liftText[`${lift}-kg`] ?? (base ? kg(base.loadKg) : ""),
          );
          const reps = decimal(
            liftText[`${lift}-reps`] ?? (base ? String(base.reps) : ""),
          );
          return Number.isFinite(loadKg) || Number.isFinite(reps)
            ? [[lift, { loadKg, reps }]]
            : [];
        }),
      );
      if (
        !skip &&
        Object.values(valid).some(
          ({ loadKg, reps }) =>
            !(
              loadKg > 0 &&
              loadKg <= 500 &&
              Number.isInteger(reps) &&
              reps >= 1 &&
              reps <= 15
            ),
        )
      )
        return setError(t.errors.lifts);
      patch({ lifts: skip ? {} : valid });
    }
    mark(index + 1);
    track("onboarding_step_completed", {
      step: steps[index] ?? "unknown",
      skipped: skip,
    });
    const nextStep = steps[index + 1];
    router.push(nextStep ? `/${nextStep}` : "/gerando");
  };
  const back = () => {
    mark(Math.max(0, index - 1));
    if (router.canGoBack()) router.back();
    else {
      const previous = steps[index - 1];
      router.replace(previous ? `/${previous}` : "/bem-vindo");
    }
  };
  const current =
    draft.injuries.find((x) => x.region === activeRegion) ??
    draft.injuries.at(-1);
  let content: ReactNode;
  switch (index) {
    case 0:
      content = goals.map((id, i) => (
        <Option
          key={id}
          title={goalNames[i] ?? id}
          description={t.goalDetails[i]}
          icon={[Target, Dumbbell, ArrowUp, Heart][i]}
          selected={draft.goal === id}
          onPress={() => patch({ goal: id })}
        />
      ));
      break;
    case 1:
      content = experiences.map((id, i) => (
        <Option
          key={id}
          title={experienceNames[i] ?? id}
          description={t.experienceDetails[i]}
          selected={draft.experience === id}
          onPress={() => patch({ experience: id })}
        />
      ));
      break;
    case 2:
      content = (
        <>
          <Label>{t.sex}</Label>
          <View style={chips}>
            {(["male", "female", "other"] as const).map((id, i) => (
              <Chip
                key={id}
                label={t.sexes[i] ?? id}
                selected={draft.sex === id}
                onPress={() => patch({ sex: id })}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["age", "heightCm"] as const).map((key, i) => (
              <View style={fill} key={key}>
                <Field
                  label={i ? t.height : t.age}
                  unit={i ? "cm" : t.years}
                  keyboardType={i ? "decimal-pad" : "number-pad"}
                  maxLength={6}
                  value={draft[key]}
                  onChangeText={(value) => patch({ [key]: value })}
                />
              </View>
            ))}
          </View>
          <Field
            label={t.weight}
            unit="kg"
            keyboardType="decimal-pad"
            maxLength={6}
            value={draft.weightKg}
            onChangeText={(weightKg) => patch({ weightKg })}
          />
          <Card style={row}>
            <Icon glyph={Lock} tone="muted" size={16} />
            <Text size={13} tone="muted" style={fill}>
              {t.privateData}
            </Text>
          </Card>
        </>
      );
      break;
    case 3:
      content = (
        <>
          <Label>{t.daysPerWeek}</Label>
          <View style={chips}>
            {[2, 3, 4, 5, 6]
              .filter(
                (n) =>
                  n !== 6 ||
                  !["new", "beginner"].includes(draft.experience ?? ""),
              )
              .map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  selected={draft.daysPerWeek === n}
                  onPress={() =>
                    patch({ daysPerWeek: n, days: defaultDays[n] ?? [] })
                  }
                />
              ))}
          </View>
          <Label>{t.whichDays}</Label>
          <View style={chips}>
            {dayNames.map((day, i) => (
              <Chip
                key={day}
                label={`${day.slice(0, 3)}.`}
                circle
                selected={draft.days.includes(i + 1)}
                onPress={() => patch({ days: toggle(draft.days, i + 1) })}
              />
            ))}
          </View>
          <Label>{t.duration}</Label>
          <View style={chips}>
            {[30, 45, 60, 75, 90].map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={draft.durationMin === n}
                onPress={() => patch({ durationMin: n })}
              />
            ))}
          </View>
          <Text size={12} tone="muted">
            {t.minutes}
          </Text>
          <Card tone="iceSurface" style={row}>
            <Display size={38} tone="ice">
              {Math.floor(draft.durationMin / 3) - 2}–
              {Math.floor(draft.durationMin / 3)}
            </Display>
            <Text size={13} style={fill}>
              {format(t.setsFit, { minutes: draft.durationMin })}
            </Text>
          </Card>
        </>
      );
      break;
    case 4:
      content = (
        <>
          {presets.map((id, i) => (
            <Option
              key={id}
              title={t.presets[i] ?? id}
              description={t.presetDetails[i]}
              icon={[House, Dumbbell, House][i]}
              selected={draft.preset === id}
              onPress={() => preset(id)}
            />
          ))}
          <Field
            label={t.gymName}
            placeholder={t.gymPlaceholder}
            maxLength={80}
            value={draft.gymName}
            onChangeText={(gymName) => patch({ gymName })}
          />
          <Text tone="muted" size={13}>
            {t.moreGyms}
          </Text>
        </>
      );
      break;
    case 5:
      content = (
        <>
          <Card tone="iceSurface" style={row}>
            <Icon glyph={Camera} tone="ice" />
            <View style={fill}>
              <Text weight="semibold">{t.scanTitle}</Text>
              <Text size={12} tone="muted">
                {t.scanLater}
              </Text>
            </View>
          </Card>
          <Label>
            {format(t.equipmentCount, { count: draft.equipment.length })}
          </Label>
          {equipment.slice(0, more ? equipment.length : 6).map((id, i) => (
            <Option
              key={id}
              check
              title={t.equipment[i] ?? id}
              selected={draft.equipment.includes(id)}
              onPress={() => patch({ equipment: toggle(draft.equipment, id) })}
            />
          ))}
          <Button
            variant="ghost"
            label={
              more ? t.showLess : format(t.showAll, { count: equipment.length })
            }
            onPress={() => showMore(!more)}
          />
          <Label>{t.plates}</Label>
          <View style={chips}>
            {plateSizes.map((n) => (
              <Chip
                key={n}
                label={kg(n)}
                selected={draft.plates.includes(n)}
                onPress={() => patch({ plates: toggle(draft.plates, n) })}
              />
            ))}
          </View>
        </>
      );
      break;
    case 6:
      content = (
        <>
          <Card>
            <Toggle
              label={t.injuryConsent}
              value={draft.healthConsent ?? false}
              onChange={(healthConsent) =>
                patch({
                  healthConsent,
                  ...(healthConsent ? {} : { injuries: [] }),
                })
              }
            />
            <Text size={12} tone="muted">
              {t.injuryOptional}
            </Text>
          </Card>
          {draft.healthConsent && (
            <View style={chips}>
              {regions.map((region) => (
                <Chip
                  key={region}
                  label={regionName(region)}
                  selected={draft.injuries.some((i) => i.region === region)}
                  onPress={() => {
                    setActiveRegion(region);
                    patch({
                      injuries: draft.injuries.some((i) => i.region === region)
                        ? draft.injuries.filter((i) => i.region !== region)
                        : [
                            ...draft.injuries,
                            { region, side: "both", triggers: [] },
                          ],
                    });
                  }}
                />
              ))}
            </View>
          )}
          {current && (
            <Card tone="raised">
              <Text weight="semibold">{regionName(current.region)}</Text>
              <Label>{t.side}</Label>
              <View style={chips}>
                {(["left", "right", "both"] as const).map((side, i) => (
                  <Chip
                    key={side}
                    label={t.sides[i] ?? side}
                    selected={current.side === side}
                    onPress={() =>
                      patch({
                        injuries: draft.injuries.map((injury) =>
                          injury.region === current.region
                            ? { ...injury, side }
                            : injury,
                        ),
                      })
                    }
                  />
                ))}
              </View>
              <Label>{t.hurtsWhen}</Label>
              <View style={chips}>
                {triggers.map((trigger, i) => (
                  <Chip
                    key={trigger}
                    label={t.triggers[i] ?? trigger}
                    selected={current.triggers.includes(trigger)}
                    onPress={() =>
                      patch({
                        injuries: draft.injuries.map((injury) =>
                          injury.region === current.region
                            ? {
                                ...injury,
                                triggers: toggle(injury.triggers, trigger),
                              }
                            : injury,
                        ),
                      })
                    }
                  />
                ))}
              </View>
            </Card>
          )}
          <Text tone="muted" size={12}>
            {t.medical}
          </Text>
        </>
      );
      break;
    case 7: {
      const bench = decimal(
        liftText["bench-press-kg"] ??
          String(draft.lifts["bench-press"]?.loadKg ?? ""),
      );
      const reps = decimal(
        liftText["bench-press-reps"] ??
          String(draft.lifts["bench-press"]?.reps ?? ""),
      );
      content = (
        <>
          {lifts.map((lift, i) => (
            <Card key={lift} style={row}>
              <Text size={13} weight="semibold" style={fill}>
                {t.lifts[i]}
              </Text>
              <View style={{ width: 74 }}>
                <Field
                  label={t.load}
                  keyboardType="decimal-pad"
                  maxLength={6}
                  placeholder="–"
                  value={
                    liftText[`${lift}-kg`] ??
                    (draft.lifts[lift] ? kg(draft.lifts[lift].loadKg) : "")
                  }
                  onChangeText={(value) =>
                    setLiftText({ ...liftText, [`${lift}-kg`]: value })
                  }
                />
              </View>
              <View style={{ width: 63 }}>
                <Field
                  label={t.reps}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="–"
                  value={
                    liftText[`${lift}-reps`] ??
                    String(draft.lifts[lift]?.reps ?? "")
                  }
                  onChangeText={(value) =>
                    setLiftText({ ...liftText, [`${lift}-reps`]: value })
                  }
                />
              </View>
            </Card>
          ))}
          {bench > 0 && reps >= 1 && reps <= 15 && (
            <Card tone="iceSurface">
              <Text>
                {format(t.benchEstimate, { kg: kg(e1rm(bench, reps)) })}
              </Text>
            </Card>
          )}
        </>
      );
      break;
    }
    default:
      content = (
        <>
          {t.integrations.map(([title, description], i) => (
            <Card key={title} style={row}>
              <Icon glyph={[Heart, Watch, Bell][i] ?? Heart} />
              <View style={fill}>
                <Text weight="semibold">{title}</Text>
                <Text tone="muted" size={12}>
                  {description}
                </Text>
                <Text size={12} tone="ice">
                  {t.unavailable}
                </Text>
              </View>
            </Card>
          ))}
          <Card tone="raised">
            <Label>{t.readinessExample}</Label>
            <Display tone="success">82</Display>
            <Text size={12} tone="muted">
              {t.readinessNote}
            </Text>
          </Card>
        </>
      );
  }
  return (
    <Screen
      header={
        <Header
          back={back}
          right={
            <Text size={12} tone="muted">
              {index + 1}/9
            </Text>
          }
        >
          <ProgressSegments step={index + 1} total={9} />
        </Header>
      }
      footer={
        <>
          {error && (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button label={copy.continue} onPress={() => next()} />
          {index >= 6 && (
            <Button
              label={
                index === 6
                  ? t.skipInjuries
                  : index === 7
                    ? t.skipLifts
                    : t.notNow
              }
              variant="ghost"
              onPress={() => next(true)}
            />
          )}
        </>
      }
      bodyStyle={{ gap: 10 }}
    >
      <Display>{t.titles[index]}</Display>
      <Text tone="muted" style={{ marginBottom: 8 }}>
        {t.descriptions[index]}
      </Text>
      {content}
    </Screen>
  );
}
