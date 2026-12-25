import { kg, plateSizes } from "@rigor/domain";
import { defaultPace, nutritionTargets } from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import {
  cardioTypes,
  equipment,
  experiences,
  goals,
  modalities,
  presets,
} from "@rigor/shared-types";
import { router } from "expo-router";
import {
  ArrowUp,
  Dumbbell,
  Heart,
  HeartPulse,
  House,
  Lock,
  PersonStanding,
  StretchHorizontal,
  Target,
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
import { nutritionNumber } from "../../nutrition/presentation";
import { PacePicker, PaceSummary } from "../../nutrition/screens/pace";
import { useStartOnboarding } from "../api";
import {
  type DietDraft,
  decimal,
  defaultMode,
  dietSteps,
  draftProfile,
  onboarding,
  type Step,
  steps,
} from "../store";

const t = copy.onboarding;
export const goalNames = t.goals;
export const experienceNames = t.experiences;
export const dayNames = t.days;
const food = copy.foodSetup;
const h = copy.hybrid;
const modalityIcons = {
  strength: Dumbbell,
  calisthenics: PersonStanding,
  cardio: HeartPulse,
  mobility: StretchHorizontal,
} as const;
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
  const { width, height } = useWindowDimensions();
  // Fits the screen without scrolling: the title scales with width and height,
  // and each title line stays on one line ("MOTIVAÇÃO" never breaks).
  const size = Math.round(Math.min(76, (width - 48) * 0.19, height * 0.085));
  const compact = height < 760;
  return (
    <Screen
      plainFooter
      bodyStyle={{
        paddingTop: compact ? 16 : 40,
        paddingHorizontal: 24,
        paddingBottom: 8,
        gap: compact ? 14 : 22,
      }}
      footer={
        <View style={{ gap: 8, paddingHorizontal: 4, paddingBottom: 4 }}>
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
      }
    >
      <Symbol width={compact ? 44 : 56} />
      <View accessible accessibilityRole="header">
        {copy.welcome.title.split("\n").map((line) => (
          <Display
            key={line}
            size={size}
            lineHeight={Math.round(size * 0.92)}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {line}
          </Display>
        ))}
        <Display
          size={size}
          lineHeight={Math.round(size * 0.92)}
          tone="primary"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {copy.welcome.punchline}
        </Display>
      </View>
      <Text size={compact ? 15 : 17} tone="muted">
        {copy.welcome.description}
      </Text>
      <View style={{ flexGrow: 1, minHeight: 8 }} />
      <Card
        tone="dangerSurface"
        style={{
          paddingVertical: compact ? 12 : 18,
          paddingHorizontal: 20,
          gap: 4,
        }}
      >
        <Label tone="accent">{copy.welcome.preview}</Label>
        <View style={{ ...row, alignItems: "baseline" }}>
          <Display size={compact ? 40 : 52}>65</Display>
          <Text tone="muted">kg ×</Text>
          <Display size={compact ? 40 : 52}>8</Display>
        </View>
        <Text size={13} tone="muted">
          {copy.welcome.note}
        </Text>
      </Card>
    </Screen>
  );
}

export function Wizard({ step }: { step: Step }) {
  const index = steps.indexOf(step);
  const { draft, patch, preset, mark } = onboarding();
  const [error, setError] = useState("");
  const [more, showMore] = useState(false);
  const startMode = defaultMode(draft.goal);
  const diet: DietDraft = draft.diet ?? {
    mode: startMode,
    pace: startMode === "maintain" ? undefined : defaultPace[startMode],
    meals: 4,
    restrictions: [],
    styles: [],
    consent: false,
  };
  const setDiet = (change: Partial<DietDraft>) =>
    patch({ diet: { ...diet, ...change } });
  const profile = draftProfile(draft);
  const targets = profile ? nutritionTargets(profile, diet) : null;
  const next = (skip = false) => {
    if (step === "objetivo" && !draft.goal) return setError(t.errors.goal);
    if (step === "experiencia" && !draft.experience)
      return setError(t.errors.experience);
    if (
      step === "sobre-voce" &&
      !bodySchema.safeParse({
        ...draft,
        age: decimal(draft.age),
        heightCm: decimal(draft.heightCm),
        weightKg: decimal(draft.weightKg),
      }).success
    )
      return setError(t.errors.body);
    if (step === "modalidades" && !draft.modalities?.length)
      return setError(h.pickOne);
    if (step === "rotina" && draft.days.length !== draft.daysPerWeek)
      return setError(format(t.errors.days, { count: draft.daysPerWeek }));
    if (dietSteps.includes(step) && skip) {
      // Nutrition is optional: skipping goes straight to the plan.
      patch({ diet: null });
      mark(steps.length);
      track("onboarding_step_completed", { step: "dieta", skipped: true });
      router.push("/gerando");
      return;
    }
    if (step === "dieta") {
      const pace =
        diet.mode === "maintain"
          ? undefined
          : (diet.pace ?? defaultPace[diet.mode]);
      patch({ diet: { ...diet, pace } });
      if (diet.mode === "maintain") {
        // No pace to choose when keeping the weight.
        mark(steps.indexOf("preferencias"));
        track("onboarding_step_completed", { step: "dieta", skipped: false });
        router.push("/preferencias");
        return;
      }
    }
    if (step === "ritmo") patch({ diet });
    if (step === "preferencias" && !diet.consent)
      return setError(t.dietConsentRequired);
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
  let content: ReactNode;
  switch (step) {
    case "objetivo":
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
    case "experiencia":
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
    case "sobre-voce":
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
    case "rotina":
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
    case "modalidades": {
      const chosen = draft.modalities ?? ["strength"];
      const priority =
        draft.priority && chosen.includes(draft.priority)
          ? draft.priority
          : chosen[0];
      content = (
        <>
          {modalities.map((item) => (
            <Option
              key={item}
              check
              icon={modalityIcons[item]}
              title={h.modalities[item]}
              description={h.modalityHints[item]}
              selected={chosen.includes(item)}
              onPress={() => {
                const next = chosen.includes(item)
                  ? chosen.filter((value) => value !== item)
                  : [...chosen, item];
                patch({
                  modalities: modalities.filter((value) =>
                    next.includes(value),
                  ),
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
                    onPress={() => patch({ priority: item })}
                  />
                ))}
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
                    selected={(draft.cardio ?? "run") === item}
                    onPress={() => patch({ cardio: item })}
                  />
                ))}
              </View>
            </>
          )}
        </>
      );
      break;
    }
    case "academia":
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
    case "equipamentos":
      content = (
        <>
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
    case "dieta":
      content = (
        <>
          {(["deficit", "maintain", "surplus"] as const).map((item) => (
            <Option
              key={item}
              title={food.goalModes[item]}
              description={food.goalHints[item]}
              selected={diet.mode === item}
              onPress={() =>
                setDiet({
                  mode: item,
                  pace: item === "maintain" ? undefined : defaultPace[item],
                })
              }
            />
          ))}
          {targets ? (
            <Card tone="iceSurface">
              <Label>{copy.foodDiary.training}</Label>
              <Display size={36} tone="ice">
                {nutritionNumber(targets.training.kcal)} kcal
              </Display>
              <Text size={13} tone="muted">
                {format(food.restEnergy, {
                  kcal: nutritionNumber(targets.rest.kcal),
                })}
              </Text>
              <Text size={13}>
                {copy.foodDiary.macros.protein}{" "}
                {nutritionNumber(targets.training.protein)} g ·{" "}
                {copy.foodDiary.macros.carbs}{" "}
                {nutritionNumber(targets.training.carbs)} g ·{" "}
                {copy.foodDiary.macros.fat}{" "}
                {nutritionNumber(targets.training.fat)} g
              </Text>
            </Card>
          ) : (
            <Card>
              <Text tone="muted">{food.unavailable}</Text>
            </Card>
          )}
        </>
      );
      break;
    case "ritmo":
      content =
        diet.mode !== "maintain" && profile ? (
          <>
            <PacePicker
              mode={diet.mode}
              weightKg={profile.weightKg}
              value={diet.pace}
              onChange={(pace) => setDiet({ pace })}
            />
            <PaceSummary
              person={profile}
              mode={diet.mode}
              pace={diet.pace ?? defaultPace[diet.mode]}
            />
          </>
        ) : (
          <Card>
            <Text tone="muted">{food.unavailable}</Text>
          </Card>
        );
      break;
    case "preferencias":
      content = (
        <>
          <Label>{food.meals}</Label>
          <View style={chips}>
            {[3, 4, 5, 6].map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={diet.meals === n}
                onPress={() => setDiet({ meals: n })}
              />
            ))}
          </View>
          <Label>{food.restrictions}</Label>
          <View style={chips}>
            <Chip
              label={food.none}
              selected={!diet.restrictions.length}
              onPress={() => setDiet({ restrictions: [] })}
            />
            {Object.entries(food.restriction).map(([item, label]) => (
              <Chip
                key={item}
                label={label}
                selected={diet.restrictions.includes(item)}
                onPress={() =>
                  setDiet({ restrictions: toggle(diet.restrictions, item) })
                }
              />
            ))}
          </View>
          <Label>{food.styles}</Label>
          <View style={chips}>
            {Object.entries(food.style).map(([item, label]) => (
              <Chip
                key={item}
                label={label}
                selected={diet.styles.includes(item)}
                onPress={() => setDiet({ styles: toggle(diet.styles, item) })}
              />
            ))}
          </View>
          <Card tone="iceSurface">
            <Toggle
              label={food.consent}
              value={diet.consent}
              onChange={(consent) => setDiet({ consent })}
            />
            <Text tone="muted" size={12}>
              {food.privacy}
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
              {index + 1}/{steps.length}
            </Text>
          }
        >
          <ProgressSegments step={index + 1} total={steps.length} />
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
          {dietSteps.includes(step) && (
            <Button
              label={t.skipDiet}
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
