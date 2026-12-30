import { format } from "@rigor/i18n";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  ErrorState,
  Field,
  fill,
  Icon,
  Label,
  row,
  Text,
  useColors,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { nutritionNumber } from "../presentation";

const t = copy.foodDiary;

export type Food = {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
export type FoodPortion = {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
/** TACO search field with the results as rows; tapping one picks it. */
export function FoodPicker({
  onPick,
  initial = "",
}: {
  onPick: (food: Food) => void;
  initial?: string;
}) {
  const colors = useColors();
  const [text, setText] = useState(initial);
  const q = text.trim();
  const query = useQuery({
    queryKey: ["nutrition", "foods", q],
    enabled: backendEnabled && q.length >= 2,
    queryFn: async () => {
      const result = await api.v1.nutrition.foods.get({ query: { q } });
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  return (
    <>
      <Field
        label={t.food}
        placeholder={t.searchExample}
        maxLength={80}
        value={text}
        onChangeText={setText}
      />
      {query.isFetching && <Text tone="muted">{t.searching}</Text>}
      {query.isError && (
        <ErrorState
          compact
          message={t.searchFailed}
          retry={copy.retry}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data?.length === 0 && <Text tone="muted">{t.noResults}</Text>}
      {/* Results as rows: name, then energy per 100 g. */}
      {query.data?.map((food) => (
        <Pressable
          key={food.id}
          accessibilityRole="button"
          onPress={() => onPick(food)}
          style={({ pressed }) => ({
            ...row,
            minHeight: 52,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View style={fill}>
            <Text numberOfLines={2}>{food.name}</Text>
            <Text size={12} tone="muted">
              {format(t.per100, { kcal: nutritionNumber(food.kcal) })}
            </Text>
          </View>
          <Icon glyph={Plus} tone="accent" size={18} />
        </Pressable>
      ))}
    </>
  );
}
/** Adds a TACO food (per 100 g) to the meal form, scaled by the grams the person ate. */
export function FoodSearch({ onAdd }: { onAdd: (item: FoodPortion) => void }) {
  const [picked, setPicked] = useState<Food>();
  const [grams, setGrams] = useState("100");
  if (!backendEnabled) return null;
  const amount = decimal(grams);
  const valid = amount > 0 && amount <= 2000;
  return (
    <Card>
      <Label>{t.foodSearch}</Label>
      {picked ? (
        <>
          <Text weight="semibold">{picked.name}</Text>
          <Field
            label={t.quantity}
            unit="g"
            keyboardType="decimal-pad"
            value={grams}
            onChangeText={setGrams}
          />
          {valid && (
            <Text size={12} tone="muted">
              {format(t.preview, {
                kcal: nutritionNumber(Math.round((picked.kcal * amount) / 100)),
                protein: nutritionNumber(
                  Math.round((picked.protein * amount) / 10) / 10,
                ),
              })}
            </Text>
          )}
          <View style={{ ...row, gap: 10 }}>
            <View style={fill}>
              <Button
                variant="outline"
                label={t.back}
                onPress={() => setPicked(undefined)}
              />
            </View>
            <View style={fill}>
              <Button
                label={t.addShort}
                style={{ minHeight: 48 }}
                disabled={!valid}
                onPress={() => {
                  const factor = amount / 100;
                  const round = (value: number) =>
                    Math.round(value * factor * 10) / 10;
                  onAdd({
                    name: picked.name,
                    grams: amount,
                    kcal: Math.round(picked.kcal * factor),
                    protein: round(picked.protein),
                    carbs: round(picked.carbs),
                    fat: round(picked.fat),
                  });
                  setPicked(undefined);
                  setGrams("100");
                }}
              />
            </View>
          </View>
        </>
      ) : (
        <FoodPicker onPick={setPicked} />
      )}
    </Card>
  );
}
