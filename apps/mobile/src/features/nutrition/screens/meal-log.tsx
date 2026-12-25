import { slots } from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { copy } from "../../../lib/i18n";
import {
  Button,
  Chip,
  Field,
  Header,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { useNutrition } from "..";
import { mealSlotLabel } from "../presentation";
import { FoodSearch } from "./food-search";

const t = copy.foodDiary;
const labels = [
  ["protein", t.macros.protein],
  ["carbs", t.macros.carbs],
  ["fat", t.macros.fat],
] as const;
type Form = Record<"title" | "kcal" | "protein" | "carbs" | "fat", string>;
const close = () =>
  router.canGoBack() ? router.back() : router.replace("/alimentacao");

/** Full screen to log a meal; a planned meal can prefill it via params. */
export function MealLog() {
  const params = useLocalSearchParams<Partial<Form> & { slot?: string }>();
  const data = useNutrition();
  const [slot, setSlot] = useState(params.slot ?? "Outro");
  const [form, setForm] = useState<Form>({
    title: params.title ?? "",
    kcal: params.kcal ?? "",
    protein: params.protein ?? "",
    carbs: params.carbs ?? "",
    fat: params.fat ?? "",
  });
  const [invalid, setInvalid] = useState(false);
  const save = () => {
    const meal = {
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
      <Label>{t.mealType}</Label>
      {/* 3 × 2 grid so no slot ends up alone on a line. */}
      {[slots.slice(0, 3), slots.slice(3)].map((line) => (
        <View key={line.join()} style={{ ...row, gap: 8 }}>
          {line.map((item) => (
            <View key={item} style={{ flex: 1, flexBasis: 0 }}>
              <Chip
                label={mealSlotLabel(item)}
                selected={slot === item}
                onPress={() => setSlot(item)}
              />
            </View>
          ))}
        </View>
      ))}
      <FoodSearch
        onAdd={(item) => {
          const add = (current: string, value: number) =>
            String(
              Math.round(((decimal(current || "0") || 0) + value) * 10) / 10,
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
    </Screen>
  );
}
