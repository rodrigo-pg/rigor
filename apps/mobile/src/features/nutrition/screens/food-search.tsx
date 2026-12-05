import { kg } from "@rigor/domain";
import { format } from "@rigor/i18n";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import { Button, Card, Field, Label, Text } from "../../../ui";
import { decimal } from "../../onboarding";
import { nutritionNumber } from "../presentation";

const t = copy.foodDiary;

type Food = {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
/** Adds a TACO food (per 100 g) to the meal form, scaled by the grams the person ate. */
export function FoodSearch({
  onAdd,
}: {
  onAdd: (item: {
    name: string;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  }) => void;
}) {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Food>();
  const [grams, setGrams] = useState("100");
  const q = text.trim();
  const query = useQuery({
    queryKey: ["nutrition", "foods", q],
    enabled: backendEnabled && q.length >= 2 && !picked,
    queryFn: async () => {
      const result = await api.v1.nutrition.foods.get({ query: { q } });
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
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
          <Button
            label={t.add}
            disabled={!valid}
            onPress={() => {
              const factor = amount / 100;
              const round = (value: number) =>
                Math.round(value * factor * 10) / 10;
              onAdd({
                name: `${picked.name} (${kg(amount)} g)`,
                kcal: Math.round(picked.kcal * factor),
                protein: round(picked.protein),
                carbs: round(picked.carbs),
                fat: round(picked.fat),
              });
              setPicked(undefined);
              setText("");
              setGrams("100");
            }}
          />
          <Button
            variant="ghost"
            label={t.chooseAnother}
            onPress={() => setPicked(undefined)}
          />
        </>
      ) : (
        <>
          <Field
            label={t.food}
            placeholder={t.searchExample}
            maxLength={80}
            value={text}
            onChangeText={setText}
          />
          {query.isFetching && <Text tone="muted">{t.searching}</Text>}
          {query.isError && <Text tone="warning">{t.searchFailed}</Text>}
          {query.data?.length === 0 && <Text tone="muted">{t.noResults}</Text>}
          {query.data?.map((food) => (
            <Button
              key={food.id}
              variant="ghost"
              label={`${food.name} · ${nutritionNumber(food.kcal)} kcal/100 g`}
              onPress={() => setPicked(food)}
            />
          ))}
        </>
      )}
      <Text size={12} tone="muted">
        {t.source}
      </Text>
    </Card>
  );
}
