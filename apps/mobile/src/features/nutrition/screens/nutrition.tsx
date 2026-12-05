import {
  mealPlan,
  shouldSuggestPostWorkoutDinner,
} from "@rigor/domain/meal-plan";
import {
  type Macros,
  type Mode,
  mealsForDay,
  modes,
  type NutritionProfile,
  nutritionTargets,
  slots,
  sumMeals,
} from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Label,
  NumberWithUnit,
  Option,
  ProgressSegments,
  Ring,
  row,
  Screen,
  Text,
  Toggle,
} from "../../../ui";
import { decimal, onboarding } from "../../onboarding";
import { useNutrition } from "..";
import { useMealPlan } from "../plan";
import { mealSlotLabel, nutritionNumber } from "../presentation";
import { FoodSearch } from "./food-search";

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
  const mode = chosen ?? nutrition.profile?.mode ?? "maintain";
  const targets = profile && nutritionTargets(profile, mode);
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
                params: { mode },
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
          {modes.map((item) => (
            <Option
              key={item}
              title={setup.modes[item]}
              description={setup.hints[item]}
              selected={mode === item}
              onPress={() => pick(item)}
            />
          ))}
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
  const { mode } = useLocalSearchParams<{ mode?: Mode }>();
  const data = useNutrition();
  const [draft, set] = useState<Partial<NutritionProfile>>({});
  const current: NutritionProfile = {
    mode: mode && modes.includes(mode) ? mode : "maintain",
    meals: 4,
    restrictions: [],
    styles: [],
    ...data.profile,
    ...draft,
    ...(mode && modes.includes(mode) ? { mode } : {}),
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
                onSuccess: () => router.replace("/hoje/alimentacao"),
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
      <Card tone="iceSurface">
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
                    onSuccess: () => router.replace("/hoje/alimentacao"),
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
export function FoodToday() {
  const { nutrition: data, saved } = useMealPlan();
  const profile = onboarding((s) => s.profile);
  const [trainingOverride, setTraining] = useState<boolean>();
  const training =
    trainingOverride ??
    (data.workoutCompleted ||
      (profile?.days ?? []).includes(new Date().getDay() || 7));
  const [slot, setSlot] = useState<string>();
  const [form, setForm] = useState({
    title: "",
    kcal: "",
    protein: "",
    carbs: "",
    fat: "",
  });
  const [invalid, setInvalid] = useState(false);
  const goals =
    profile && data.profile
      ? nutritionTargets(profile, data.profile.mode, data.weeklyOffset)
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
  const save = () => {
    const meal = {
      title: form.title.trim(),
      slot: slot ?? "Outro",
      kcal: decimal(form.kcal),
      protein: decimal(form.protein || "0"),
      carbs: decimal(form.carbs || "0"),
      fat: decimal(form.fat || "0"),
    };
    if (
      !meal.title ||
      !(meal.kcal > 0 && meal.kcal <= 5000) ||
      [meal.protein, meal.carbs, meal.fat].some(
        (v) => !Number.isFinite(v) || v < 0 || v > 999,
      )
    ) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    data.add.mutate(meal, {
      onSuccess: () => {
        setSlot(undefined);
        setForm({ title: "", kcal: "", protein: "", carbs: "", fat: "" });
      },
    });
  };
  return (
    <Screen tab>
      <View style={row}>
        <Display style={fill}>{copy.today.nutrition}</Display>
        <Button
          label={t.goal}
          variant="ghost"
          onPress={() => router.push("/nutricao/meta")}
        />
      </View>
      {data.profile && (
        <Button
          label={t.weekly}
          variant="outline"
          onPress={() => router.push("/nutricao/semana")}
        />
      )}
      {data.profile && (
        <Button
          label={t.menu}
          variant="outline"
          onPress={() => router.push("/nutricao/cardapio")}
        />
      )}
      {data.profile && (
        <Button
          label={t.photo}
          variant="outline"
          onPress={() => router.push("/nutricao/camera")}
        />
      )}
      {data.profile && (
        <Button
          label={t.barcode}
          variant="outline"
          onPress={() => router.push("/nutricao/codigo")}
        />
      )}
      {data.query.isFetching && !data.profile ? (
        <Text tone="muted">{t.loading}</Text>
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
        <Card>
          <Text>{t.setupHint}</Text>
          <Button
            label={t.setup}
            onPress={() => router.push("/nutricao/meta")}
          />
        </Card>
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
          <Card style={row}>
            <Ring size={104} progress={used.kcal / target.kcal} tone="primary">
              <Display size={30}>
                {nutritionNumber(Math.abs(target.kcal - used.kcal))}
              </Display>
              <Text size={10} tone="muted">
                {used.kcal > target.kcal ? t.over : t.remaining}
              </Text>
            </Ring>
            <View style={{ ...fill, gap: 8 }}>
              {labels.map(([key, label]) => (
                <Text key={key} tone="muted" size={12}>
                  {label} · {nutritionNumber(used[key])} /{" "}
                  {nutritionNumber(target[key])} g
                </Text>
              ))}
            </View>
          </Card>
          <Label>{t.meals}</Label>
          {(
            saved?.meals.map((meal) => meal.slot) ??
            mealsForDay(data.profile?.meals ?? 4)
          ).map((item) => {
            const postWorkout = item === "Jantar" && suggestDinner;
            const meal =
              saved?.meals.find((entry) => entry.slot === item) ??
              (postWorkout ? postWorkoutDinner : undefined);
            return (
              <Card key={item}>
                <View style={row}>
                  <Text weight="semibold" style={fill}>
                    {postWorkout ? t.dinner : mealSlotLabel(item)}
                  </Text>
                  <Button
                    label={t.log}
                    variant="ghost"
                    onPress={() => {
                      setForm(
                        meal
                          ? {
                              title: meal.items
                                .map((ingredient) => ingredient.name)
                                .join(", ")
                                .slice(0, 100),
                              kcal: String(meal.kcal),
                              protein: String(meal.protein),
                              carbs: String(meal.carbs),
                              fat: String(meal.fat),
                            }
                          : {
                              title: "",
                              kcal: "",
                              protein: "",
                              carbs: "",
                              fat: "",
                            },
                      );
                      setSlot(item);
                    }}
                  />
                </View>
                {meal && (
                  <Text size={12} tone="muted">
                    {meal.items
                      .map(
                        (ingredient) =>
                          `${ingredient.name} · ${nutritionNumber(ingredient.grams)} g`,
                      )
                      .join(" · ")}
                  </Text>
                )}
              </Card>
            );
          })}
          {data.meals.map((meal) => (
            <Card key={meal.id}>
              <Text weight="semibold">{meal.title}</Text>
              <Text tone="muted">
                {mealSlotLabel(meal.slot)} · {nutritionNumber(meal.kcal)} kcal
              </Text>
              <Button
                label={t.remove}
                variant="ghost"
                disabled={data.remove.isPending}
                onPress={() => data.remove.mutate(meal.id)}
              />
            </Card>
          ))}
          {data.remove.isError && (
            <Text tone="warning" accessibilityRole="alert">
              {t.removeFailed}
            </Text>
          )}
          {slot ? (
            <Card>
              <Label>{format(t.logSlot, { slot: mealSlotLabel(slot) })}</Label>
              <View style={wrap}>
                {slots.map((item) => (
                  <Chip
                    key={item}
                    label={mealSlotLabel(item)}
                    selected={slot === item}
                    onPress={() => setSlot(item)}
                  />
                ))}
              </View>
              <FoodSearch
                onAdd={(item) => {
                  const add = (current: string, value: number) =>
                    String(
                      Math.round(
                        ((decimal(current || "0") || 0) + value) * 10,
                      ) / 10,
                    );
                  setForm({
                    title: [form.title.trim(), item.name]
                      .filter(Boolean)
                      .join(", ")
                      .slice(0, 100),
                    kcal: add(form.kcal, item.kcal),
                    protein: add(form.protein, item.protein),
                    carbs: add(form.carbs, item.carbs),
                    fat: add(form.fat, item.fat),
                  });
                }}
              />
              <Field
                label={t.name}
                maxLength={100}
                value={form.title}
                onChangeText={(title) => setForm({ ...form, title })}
              />
              <Field
                label={t.energy}
                unit="kcal"
                keyboardType="decimal-pad"
                value={form.kcal}
                onChangeText={(kcal) => setForm({ ...form, kcal })}
              />
              {labels.map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  unit="g"
                  keyboardType="decimal-pad"
                  value={form[key]}
                  onChangeText={(value) => setForm({ ...form, [key]: value })}
                />
              ))}
              {(invalid || data.add.isError) && (
                <Text tone="warning" accessibilityRole="alert">
                  {invalid ? t.invalid : t.saveFailed}
                </Text>
              )}
              <Button
                label={t.save}
                disabled={data.add.isPending}
                onPress={save}
              />
              <Button
                label={t.cancel}
                variant="ghost"
                onPress={() => setSlot(undefined)}
              />
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}
