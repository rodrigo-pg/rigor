import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { copy } from "../../../lib/i18n";
import {
  Button,
  Card,
  Field,
  fill,
  Header,
  IconAction,
  Label,
  PillButton,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { useNutrition } from "..";
import { mealSlotLabel, nutritionNumber } from "../presentation";
import { type FoodPortion, FoodSearch } from "./food-search";
import { SlotPicker } from "./slot-picker";

const t = copy.foodDiary;
const labels = [
  ["protein", t.macros.protein],
  ["carbs", t.macros.carbs],
  ["fat", t.macros.fat],
] as const;
type Form = Record<"title" | "kcal" | "protein" | "carbs" | "fat", string>;
const close = () =>
  router.canGoBack() ? router.back() : router.replace("/alimentacao");
/** Meal type that fits the time of day, when the person didn't pick one. */
export function slotForHour(hour: number) {
  return hour < 10
    ? "Café"
    : hour < 15
      ? "Almoço"
      : hour < 18
        ? "Lanche"
        : hour < 22
          ? "Jantar"
          : "Ceia";
}
const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Logs a meal. Coming from a meal's "+" the type is already set (no second
 * pick); foods added from the TACO search are listed one per line.
 */
export function MealLog() {
  const params = useLocalSearchParams<Partial<Form> & { slot?: string }>();
  const data = useNutrition();
  const [slot, setSlot] = useState(
    params.slot ?? slotForHour(new Date().getHours()),
  );
  const [picking, setPicking] = useState(!params.slot);
  const [foods, setFoods] = useState<FoodPortion[]>([]);
  const [form, setForm] = useState<Form>({
    title: params.title ?? "",
    kcal: params.kcal ?? "",
    protein: params.protein ?? "",
    carbs: params.carbs ?? "",
    fat: params.fat ?? "",
  });
  const [invalid, setInvalid] = useState(false);
  const total = foods.reduce(
    (sum, food) => ({
      kcal: sum.kcal + food.kcal,
      protein: sum.protein + food.protein,
      carbs: sum.carbs + food.carbs,
      fat: sum.fat + food.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const save = () => {
    const meal = foods.length
      ? {
          title: (
            form.title.trim() || foods.map((food) => food.name).join(", ")
          ).slice(0, 100),
          slot,
          kcal: Math.round(total.kcal),
          protein: round(total.protein),
          carbs: round(total.carbs),
          fat: round(total.fat),
        }
      : {
          title: form.title.trim(),
          slot,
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
    data.add.mutate(meal, { onSuccess: close });
  };
  return (
    <Screen
      header={
        <Header back={close}>
          {format(t.logSlot, { slot: mealSlotLabel(slot) })}
        </Header>
      }
      footer={
        <>
          {(invalid || data.add.isError) && (
            <Text tone="warning" accessibilityRole="alert">
              {invalid ? t.invalid : t.saveFailed}
            </Text>
          )}
          <Button label={t.save} disabled={data.add.isPending} onPress={save} />
        </>
      }
    >
      {picking ? (
        <>
          <Label>{t.mealType}</Label>
          <SlotPicker
            value={slot}
            onChange={(value) => {
              setSlot(value);
              if (params.slot) setPicking(false);
            }}
          />
        </>
      ) : (
        <View style={row}>
          <View style={fill}>
            <Label>{t.mealType}</Label>
          </View>
          <PillButton
            label={`${mealSlotLabel(slot)} · ${t.change}`}
            tone="text"
            onPress={() => setPicking(true)}
          />
        </View>
      )}
      <FoodSearch onAdd={(food) => setFoods([...foods, food])} />
      {foods.length > 0 && (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {foods.map((food, index) => (
            <View
              key={`${food.name}-${index}`}
              style={{ ...row, minHeight: 56 }}
            >
              <View style={fill}>
                <Text weight="semibold" numberOfLines={2}>
                  {food.name}
                </Text>
                <Text size={12} tone="muted">
                  {nutritionNumber(food.grams)} g · {nutritionNumber(food.kcal)}{" "}
                  kcal
                </Text>
              </View>
              <IconAction
                label={t.removeFood}
                icon={Trash2}
                onPress={() =>
                  setFoods(foods.filter((_, other) => other !== index))
                }
              />
            </View>
          ))}
          <Text weight="semibold" style={{ paddingVertical: 10 }}>
            {format(t.totals, {
              kcal: nutritionNumber(Math.round(total.kcal)),
              protein: nutritionNumber(round(total.protein)),
              carbs: nutritionNumber(round(total.carbs)),
              fat: nutritionNumber(round(total.fat)),
            })}
          </Text>
        </Card>
      )}
      <Field
        label={foods.length ? t.nameOptional : t.name}
        maxLength={100}
        value={form.title}
        onChangeText={(title) => setForm({ ...form, title })}
      />
      {!foods.length && (
        <>
          <Field
            label={t.energy}
            unit="kcal"
            keyboardType="decimal-pad"
            value={form.kcal}
            onChangeText={(kcal) => setForm({ ...form, kcal })}
          />
          <View style={{ ...row, alignItems: "flex-start" }}>
            {labels.map(([key, label]) => (
              <View key={key} style={{ flex: 1 }}>
                <Field
                  label={`${label} (g)`}
                  keyboardType="decimal-pad"
                  value={form[key]}
                  onChangeText={(value) => setForm({ ...form, [key]: value })}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
