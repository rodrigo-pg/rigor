import {
  mealPlan,
  shouldSuggestPostWorkoutDinner,
} from "@rigor/domain/meal-plan";
import {
  defaultPace,
  type Macros,
  type Mode,
  mealsForDay,
  modes,
  type NutritionProfile,
  nutritionTargets,
  sumMeals,
} from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import {
  CalendarCheck,
  Camera,
  ChevronRight,
  type LucideIcon,
  PenLine,
  ScanBarcode,
  Target,
  Trash2,
  UtensilsCrossed,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { haptic } from "../../../lib/haptics";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  AddButton,
  Button,
  Card,
  Chip,
  Display,
  fill,
  Header,
  Icon,
  IconAction,
  Label,
  ListLink,
  Loading,
  NumberWithUnit,
  Option,
  PillButton,
  ProgressSegments,
  Ring,
  row,
  Screen,
  SkeletonCard,
  Text,
  Toggle,
  useColors,
} from "../../../ui";
import { showToast } from "../../../ui/snackbar";
import { onboarding } from "../../onboarding";
import { useNutrition } from "..";
import { useMealPlan } from "../plan";
import { mealSlotLabel, nutritionNumber } from "../presentation";
import { GoalRow } from "./goal-row";
import { PacePicker, PaceSummary } from "./pace";
import { SupplementsCard } from "./supplements";
import { WaterCard } from "./water";

const setup = copy.foodSetup;
const t = copy.foodDiary;
const labels = [
  ["protein", t.macros.protein],
  ["carbs", t.macros.carbs],
  ["fat", t.macros.fat],
] as const;
const wrap = { ...row, flexWrap: "wrap" } as const;
const back = () =>
  router.canGoBack() ? router.back() : router.replace("/hoje");
const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
function Metrics({ items }: { items: Macros }) {
  return (
    <View style={row}>
      {labels.map(([key, label]) => (
        <View key={key} style={fill}>
          <Text size={11} tone="muted">
            {label}
          </Text>
          <Display size={26} tone={key === "protein" ? "accent" : "text"}>
            {nutritionNumber(items[key])} g
          </Display>
        </View>
      ))}
    </View>
  );
}
export function Targets() {
  const profile = onboarding((s) => s.profile);
  const nutrition = useNutrition();
  const [chosen, pick] = useState<Mode>();
  const [chosenPace, pickPace] = useState<number>();
  const mode = chosen ?? nutrition.profile?.mode ?? "maintain";
  const pace =
    mode === "maintain"
      ? undefined
      : (chosenPace ??
        (nutrition.profile?.mode === mode
          ? nutrition.profile.pace
          : undefined) ??
        defaultPace[mode]);
  const targets = profile && nutritionTargets(profile, { mode, pace });
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {copy.today.nutrition}
        </Header>
      }
      footer={
        targets ? (
          <Button
            label={copy.continue}
            onPress={() =>
              router.push({
                pathname: "/nutricao/preferencias",
                params: pace ? { mode, pace: String(pace) } : { mode },
              })
            }
          />
        ) : undefined
      }
    >
      <ProgressSegments step={1} total={3} />
      <Display>{setup.title}</Display>
      <Text tone="muted">{setup.estimate}</Text>
      {targets ? (
        <>
          {(["deficit", "maintain", "surplus"] as const).map((item) => (
            <Option
              key={item}
              title={setup.goalModes[item]}
              description={setup.goalHints[item]}
              selected={mode === item}
              onPress={() => {
                pick(item);
                pickPace(undefined);
              }}
            />
          ))}
          {mode !== "maintain" && profile && (
            <>
              <Label>{copy.onboarding.titles[7]}</Label>
              <PacePicker
                mode={mode}
                weightKg={profile.weightKg}
                value={pace}
                onChange={pickPace}
              />
              <PaceSummary
                person={profile}
                mode={mode}
                pace={pace ?? defaultPace[mode]}
              />
            </>
          )}
          <Card>
            <View style={row}>
              <View style={fill}>
                <Label>{t.training}</Label>
              </View>
              <NumberWithUnit
                value={nutritionNumber(targets.training.kcal)}
                unit="kcal"
                size={36}
              />
            </View>
            <Metrics items={targets.training} />
            <Text size={12} tone="muted">
              {format(setup.restEnergy, {
                kcal: nutritionNumber(targets.rest.kcal),
              })}
            </Text>
          </Card>
        </>
      ) : (
        <Card>
          <Text>{setup.unavailable}</Text>
        </Card>
      )}
    </Screen>
  );
}
export function Preferences() {
  const { mode, pace } = useLocalSearchParams<{ mode?: Mode; pace?: string }>();
  const data = useNutrition();
  const [draft, set] = useState<Partial<NutritionProfile>>({});
  const current: NutritionProfile = {
    mode: mode && modes.includes(mode) ? mode : "maintain",
    meals: 4,
    restrictions: [],
    styles: [],
    ...data.profile,
    ...draft,
    ...(mode && modes.includes(mode)
      ? { mode, pace: mode === "maintain" || !pace ? undefined : Number(pace) }
      : {}),
  };
  const [consent, setConsent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {copy.today.nutrition}
        </Header>
      }
      footer={
        <>
          {data.update.isError && (
            <Text tone="warning" accessibilityRole="alert">
              {setup.saveFailed}
            </Text>
          )}
          <Button
            label={data.update.isPending ? setup.saving : setup.save}
            disabled={!consent || data.update.isPending}
            onPress={() =>
              data.update.mutate(current, {
                onSuccess: () => router.replace("/alimentacao"),
              })
            }
          />
        </>
      }
    >
      <ProgressSegments step={2} total={3} />
      <Display>{setup.preferences}</Display>
      <Label>{setup.meals}</Label>
      <View style={wrap}>
        {[3, 4, 5, 6].map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={n === current.meals}
            onPress={() => set({ ...draft, meals: n })}
          />
        ))}
      </View>
      <Label>{setup.restrictions}</Label>
      <View style={wrap}>
        <Chip
          label={setup.none}
          selected={!current.restrictions.length}
          onPress={() => set({ ...draft, restrictions: [] })}
        />
        {Object.entries(setup.restriction).map(([item, label]) => (
          <Chip
            key={item}
            label={label}
            selected={current.restrictions.includes(item)}
            onPress={() =>
              set({
                ...draft,
                restrictions: toggle(current.restrictions, item),
              })
            }
          />
        ))}
      </View>
      <Label>{setup.styles}</Label>
      <View style={wrap}>
        {Object.entries(setup.style).map(([item, label]) => (
          <Chip
            key={item}
            label={label}
            selected={current.styles.includes(item)}
            onPress={() =>
              set({ ...draft, styles: toggle(current.styles, item) })
            }
          />
        ))}
      </View>
      {backendEnabled && (
        <Card>
          <Toggle
            label={setup.automatic}
            value={current.autoMealPlan ?? false}
            onChange={(autoMealPlan) => set({ ...draft, autoMealPlan })}
          />
          <Text tone="muted" size={12}>
            {setup.automaticHint}
          </Text>
        </Card>
      )}
      <Card callout>
        <Toggle label={setup.consent} value={consent} onChange={setConsent} />
        <Text tone="muted" size={12}>
          {setup.privacy}
        </Text>
      </Card>
      {data.profile && (
        <Card>
          {confirmDelete ? (
            <>
              <Text>{setup.deleteHint}</Text>
              {data.disable.isError && (
                <Text accessibilityRole="alert" tone="warning">
                  {setup.deleteFailed}
                </Text>
              )}
              <Button
                label={setup.confirmDelete}
                variant="outline"
                disabled={data.disable.isPending}
                onPress={() =>
                  data.disable.mutate(undefined, {
                    onSuccess: () => router.replace("/alimentacao"),
                  })
                }
              />
              <Button
                label={setup.cancelDelete}
                variant="ghost"
                disabled={data.disable.isPending}
                onPress={() => setConfirmDelete(false)}
              />
            </>
          ) : (
            <Button
              label={setup.disable}
              variant="ghost"
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </Card>
      )}
    </Screen>
  );
}
const macroTone = { protein: "accent", carbs: "ice", fat: "muted" } as const;
/** Macro progress bars: label, "used g / target" and a colored bar. */
function MacroBars({
  used,
  target,
  compact = false,
}: {
  used: Macros;
  target: Macros;
  compact?: boolean;
}) {
  return (
    <View style={{ ...fill, gap: compact ? 8 : 12 }}>
      {labels.map(([key, label]) => (
        <GoalRow
          key={key}
          label={label}
          done={nutritionNumber(used[key])}
          target={nutritionNumber(target[key])}
          unit="g"
          progress={target[key] ? used[key] / target[key] : 0}
          tone={macroTone[key]}
          compact={compact}
        />
      ))}
    </View>
  );
}
/** Calories ring: remaining (or excess) kcal in the middle. */
function KcalRing({
  used,
  target,
  size,
}: {
  used: number;
  target: number;
  size: number;
}) {
  return (
    <Ring size={size} progress={used / target} tone="primary">
      <View style={{ width: size - 30, alignItems: "center" }}>
        <Display
          size={Math.round(size / 3.6)}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {nutritionNumber(Math.abs(target - used))}
        </Display>
        <Text size={11} tone="muted" numberOfLines={1}>
          {used > target ? t.overShort : t.left}
        </Text>
      </View>
    </Ring>
  );
}
/** One way to log a meal (type, photo, barcode) inside the log card. */
function LogOption({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: LucideIcon;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t.logMeal}: ${label}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexBasis: 0,
        alignItems: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: c.raised,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={glyph} tone="accent" size={22} />
      <Text size={13} weight="semibold">
        {label}
      </Text>
    </Pressable>
  );
}
/** Compact shortcut: icon and label in one line. */
function ShortcutRow({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: LucideIcon;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        flex: 1,
        flexBasis: 0,
        gap: 10,
        minHeight: 64,
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={glyph} tone="accent" size={20} />
      <Text size={14} weight="semibold" style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}
/** Compact summary of today's nutrition for the home screen. */
export function NutritionSummary() {
  const data = useNutrition();
  const profile = onboarding((s) => s.profile);
  const training =
    data.workoutCompleted ||
    (profile?.days ?? []).includes(new Date().getDay() || 7);
  const target =
    profile && data.profile
      ? (nutritionTargets(profile, data.profile, data.weeklyOffset)?.[
          training ? "training" : "rest"
        ] ?? null)
      : null;
  const used = sumMeals(data.meals);
  const open = () => router.push("/alimentacao");
  // Shimmer while the day loads instead of the "set up" card flashing.
  if (backendEnabled && data.query.isPending) return <SkeletonCard lines={3} />;
  if (!target)
    return (
      <Card>
        <ListLink
          glyph={UtensilsCrossed}
          title={t.todayTitle}
          subtitle={t.setupHome}
          onPress={open}
        />
      </Card>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t.todayTitle}, ${t.openDiet}`}
      onPress={open}
    >
      <Card style={row}>
        <KcalRing used={used.kcal} target={target.kcal} size={92} />
        <View style={{ ...fill, gap: 8 }}>
          <Label>{t.todayTitle}</Label>
          <MacroBars used={used} target={target} compact />
        </View>
        <Icon glyph={ChevronRight} tone="muted" size={18} />
      </Card>
    </Pressable>
  );
}
export function FoodToday() {
  const { nutrition: data, saved } = useMealPlan();
  const profile = onboarding((s) => s.profile);
  const [trainingOverride, setTraining] = useState<boolean>();
  const colors = useColors();
  const training =
    trainingOverride ??
    (data.workoutCompleted ||
      (profile?.days ?? []).includes(new Date().getDay() || 7));
  const goals =
    profile && data.profile
      ? nutritionTargets(profile, data.profile, data.weeklyOffset)
      : null;
  const target = goals?.[training ? "training" : "rest"];
  const suggestDinner = shouldSuggestPostWorkoutDinner(
    training,
    data.workoutCompleted,
    data.meals.map((meal) => meal.slot),
  );
  const postWorkoutDinner =
    suggestDinner && data.profile && goals
      ? mealPlan(data.profile, goals.training, true).meals.find(
          (meal) => meal.slot === "Jantar",
        )
      : undefined;
  const used = sumMeals(data.meals);
  const logMeal = (params?: Record<string, string>) =>
    router.push({ pathname: "/nutricao/registrar", params });
  return (
    <View style={fill}>
      <Screen tab refresh>
        <View style={row}>
          <Display style={fill}>{copy.today.nutrition}</Display>
          <PillButton
            label={t.goal}
            icon={Target}
            tone="text"
            onPress={() => router.push("/nutricao/meta")}
          />
        </View>
        {data.query.isFetching && !data.profile ? (
          <Loading label={t.loading} block />
        ) : data.query.isError ? (
          <>
            <Text accessibilityRole="alert">{t.loadFailed}</Text>
            <Button
              label={copy.retry}
              onPress={() => {
                void data.query.refetch();
              }}
            />
          </>
        ) : !target ? (
          <>
            <WaterCard />
            <SupplementsCard />
            <Card>
              <Text>{t.setupHint}</Text>
              <Button
                label={t.setup}
                onPress={() => router.push("/nutricao/meta")}
              />
            </Card>
          </>
        ) : (
          <>
            <View style={row}>
              <Chip
                label={t.training}
                selected={training}
                onPress={() => setTraining(true)}
              />
              <Chip
                label={t.rest}
                selected={!training}
                onPress={() => setTraining(false)}
              />
            </View>
            <Card style={{ ...row, gap: 18 }}>
              <KcalRing used={used.kcal} target={target.kcal} size={116} />
              <MacroBars used={used} target={target} />
            </Card>
            <WaterCard />
            <SupplementsCard />
            <Card style={{ gap: 12 }}>
              <Label>{t.logMeal}</Label>
              <View style={{ ...row, gap: 8 }}>
                {(
                  [
                    [t.logType, PenLine, () => logMeal()],
                    [t.logPhoto, Camera, () => router.push("/nutricao/camera")],
                    [
                      t.logCode,
                      ScanBarcode,
                      () => router.push("/nutricao/codigo"),
                    ],
                  ] as const
                ).map(([label, glyph, onPress]) => (
                  <LogOption
                    key={label}
                    label={label}
                    glyph={glyph}
                    onPress={onPress}
                  />
                ))}
              </View>
            </Card>
            <View style={{ ...row, gap: 10 }}>
              {(
                [
                  [t.weeklyShort, CalendarCheck, "/nutricao/semana"],
                  [t.menuShort, UtensilsCrossed, "/nutricao/cardapio"],
                ] as const
              ).map(([label, glyph, href]) => (
                <ShortcutRow
                  key={href}
                  label={label}
                  glyph={glyph}
                  onPress={() => router.push(href)}
                />
              ))}
            </View>
            <Label>{t.meals}</Label>
            {/* One card per meal: what was logged in it, or the planned
                suggestion while nothing was logged yet. */}
            {[
              ...new Set([
                ...(saved?.meals.map((meal) => meal.slot) ??
                  mealsForDay(data.profile?.meals ?? 4)),
                ...data.meals.map((meal) => meal.slot),
              ]),
            ].map((item) => {
              const postWorkout = item === "Jantar" && suggestDinner;
              const meal =
                saved?.meals.find((entry) => entry.slot === item) ??
                (postWorkout ? postWorkoutDinner : undefined);
              const logged = data.meals.filter((entry) => entry.slot === item);
              const name = postWorkout ? t.dinner : mealSlotLabel(item);
              const kcal = logged.reduce((sum, entry) => sum + entry.kcal, 0);
              return (
                <Card key={item}>
                  <View style={row}>
                    <View style={fill}>
                      <Text weight="semibold">{name}</Text>
                      {logged.length > 0 && (
                        <Text size={12} tone="muted">
                          {nutritionNumber(Math.round(kcal))} kcal
                        </Text>
                      )}
                    </View>
                    <AddButton
                      label={format(t.logSlot, { slot: name })}
                      onPress={() =>
                        logMeal(
                          meal && !logged.length
                            ? {
                                slot: item,
                                title: meal.items
                                  .map((ingredient) => ingredient.name)
                                  .join(", ")
                                  .slice(0, 100),
                                kcal: String(meal.kcal),
                                protein: String(meal.protein),
                                carbs: String(meal.carbs),
                                fat: String(meal.fat),
                              }
                            : { slot: item },
                        )
                      }
                    />
                  </View>
                  {logged.length === 0 && meal && (
                    <Text size={12} tone="muted">
                      {meal.items
                        .map(
                          (ingredient) =>
                            `${ingredient.name} · ${nutritionNumber(ingredient.grams)} g`,
                        )
                        .join(" · ")}
                    </Text>
                  )}
                  {logged.map((entry) => (
                    <View
                      key={entry.id}
                      style={{
                        ...row,
                        minHeight: 48,
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        paddingTop: 8,
                      }}
                    >
                      <View style={fill}>
                        <Text numberOfLines={2}>{entry.title}</Text>
                        <Text size={12} tone="muted">
                          {nutritionNumber(entry.kcal)} kcal ·{" "}
                          {nutritionNumber(entry.protein)} g{" "}
                          {t.macros.protein.toLowerCase()}
                        </Text>
                      </View>
                      {/* Deletes right away; the snackbar offers Undo. */}
                      <IconAction
                        label={t.remove}
                        icon={Trash2}
                        disabled={data.remove.isPending}
                        onPress={() =>
                          data.remove.mutate(entry.id, {
                            onSuccess: () => {
                              haptic.tap();
                              showToast(t.removed, {
                                label: copy.undo,
                                run: () =>
                                  data.add.mutate({
                                    title: entry.title,
                                    slot: entry.slot,
                                    kcal: entry.kcal,
                                    protein: entry.protein,
                                    carbs: entry.carbs,
                                    fat: entry.fat,
                                  }),
                              });
                            },
                          })
                        }
                      />
                    </View>
                  ))}
                </Card>
              );
            })}
            {data.remove.isError && (
              <Text tone="warning" accessibilityRole="alert">
                {t.removeFailed}
              </Text>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}
