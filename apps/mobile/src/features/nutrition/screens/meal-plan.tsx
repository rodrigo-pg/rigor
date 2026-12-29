import { mealPlan } from "@rigor/domain/meal-plan";
import { offsetDate } from "@rigor/domain/nutrition-review";
import { format } from "@rigor/i18n";
import { router } from "expo-router";
import { ListChecks, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Share, View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Chip,
  Display,
  fill,
  Header,
  IconButton,
  Label,
  ListLink,
  Loading,
  Option,
  row,
  Screen,
  Text,
} from "../../../ui";
import { todayDate } from "..";
import { useMealPlan } from "../plan";
import { mealSlotLabel, nutritionNumber } from "../presentation";
import { mondayOf, useShopping } from "../shopping";

const back = () =>
  router.canGoBack() ? router.back() : router.replace("/alimentacao");
const t = copy.menu;
const diary = copy.foodDiary;
const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const ingredient = (item: { id: string; name: string }) =>
  Object.hasOwn(t.ingredients, item.id)
    ? t.ingredients[item.id as keyof typeof t.ingredients]
    : item.name;
const categoryLabel = (category: string) =>
  Object.hasOwn(t.categories, category)
    ? t.categories[category as keyof typeof t.categories]
    : category;
export function Menu() {
  const today = todayDate();
  const [date, setDate] = useState(today);
  const { nutrition, target, save, saved, suggest } = useMealPlan(date);
  const [savedDate, setSavedDate] = useState<string>();
  const [draft, setDraft] = useState<{
    training: boolean;
    variants: number[];
  }>();
  const selected = draft ?? saved ?? { training: true, variants: [] };
  const profile = nutrition.profile;
  const result =
    target && profile
      ? mealPlan(
          profile,
          target[selected.training ? "training" : "rest"],
          selected.training,
          selected.variants,
        )
      : null;
  const shift = (index?: number) => {
    if (result)
      setDraft({
        training: result.training,
        variants: result.variants.map((v, i) =>
          index === undefined || index === i ? (v + 1) % 4 : v,
        ),
      });
  };
  return (
    <Screen
      header={
        <Header
          back={back}
          backLabel={copy.groups.back}
          right={
            <IconButton
              icon={ListChecks}
              label={t.shopping}
              onPress={() => router.push("/nutricao/compras")}
            />
          }
        >
          {date === today
            ? t.today
            : format(t.dated, { date: shortDate(date) })}
        </Header>
      }
      footer={
        result ? (
          <>
            {save.isError && (
              <Text accessibilityRole="alert" tone="warning">
                {save.error?.message === "PREMIUM" ? t.premium : t.failed}
              </Text>
            )}
            <Button
              label={save.isPending ? copy.foodSetup.saving : t.use}
              disabled={save.isPending}
              onPress={() =>
                save.mutate(
                  { training: result.training, variants: result.variants },
                  {
                    onSuccess: () => setSavedDate(date),
                    onError: (error) => {
                      if (error.message === "PREMIUM") router.push("/paywall");
                    },
                  },
                )
              }
            />
            <Button
              label={t.alternate}
              variant="outline"
              disabled={save.isPending}
              onPress={() => shift()}
            />
            {backendEnabled && (
              <>
                <Button
                  label={suggest.isPending ? t.suggesting : t.suggest}
                  variant="ghost"
                  disabled={save.isPending || suggest.isPending}
                  onPress={() =>
                    suggest.mutate(selected.training, {
                      onSuccess: (value) =>
                        setDraft({
                          training: value.training,
                          variants: value.variants,
                        }),
                      onError: (error) => {
                        if (error.message === "PREMIUM")
                          router.push("/paywall");
                      },
                    })
                  }
                />
                <Text size={12} tone="muted">
                  {t.ai}
                </Text>
              </>
            )}
          </>
        ) : undefined
      }
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Button
          label={t.previous}
          variant="ghost"
          disabled={save.isPending}
          onPress={() => {
            setDraft(undefined);
            setDate(offsetDate(date, -1));
          }}
        />
        <Button
          label={t.next}
          variant="ghost"
          disabled={save.isPending}
          onPress={() => {
            setDraft(undefined);
            setDate(offsetDate(date, 1));
          }}
        />
      </View>
      {savedDate === date && (
        <Text tone="success" accessibilityRole="alert">
          {t.saved}
        </Text>
      )}
      {result ? (
        <>
          <View style={row}>
            <Chip
              label={diary.training}
              selected={selected.training}
              onPress={() => setDraft({ ...selected, training: true })}
            />
            <Chip
              label={diary.rest}
              selected={!selected.training}
              onPress={() => setDraft({ ...selected, training: false })}
            />
          </View>
          <Display>{selected.training ? diary.training : diary.rest}</Display>
          <Text tone="muted">
            {format(diary.preview, {
              kcal: nutritionNumber(result.totals.kcal),
              protein: nutritionNumber(result.totals.protein),
            })}
          </Text>
          {result.meals.map((meal, i) => (
            <ListLink
              key={meal.slot}
              divider={i < result.meals.length - 1}
              title={`${mealSlotLabel(meal.slot)} · ${nutritionNumber(meal.kcal)} kcal`}
              subtitle={meal.items
                .map(
                  (item) =>
                    `${ingredient(item)} ${nutritionNumber(item.grams)} g`,
                )
                .join(" · ")}
              onPress={() => shift(i)}
            />
          ))}
          <Card tone="iceSurface">
            <Text>{t.swap}</Text>
            {!result.closeToTarget && <Text tone="warning">{t.offTarget}</Text>}
            <Text size={12} tone="muted">
              {t.disclaimer}
            </Text>
          </Card>
        </>
      ) : (
        <Card>
          <Text>{t.setup}</Text>
          <Button
            label={diary.setup}
            onPress={() => router.push("/nutricao/meta")}
          />
        </Card>
      )}
    </Screen>
  );
}
export function Shopping() {
  const [week, setWeek] = useState(() => mondayOf(todayDate()));
  const { end, days, items, mark, query } = useShopping(week);
  const range = `${shortDate(week)} – ${shortDate(end)}`;
  const [failed, setFailed] = useState(false);
  const amount = (grams: number) =>
    grams >= 1000
      ? `${nutritionNumber(grams / 1000)} kg`
      : `${nutritionNumber(grams)} g`;
  const share = () => {
    const message = [
      format(t.shareTitle, { range }),
      ...items
        .filter((item) => !item.checked)
        .map((item) => `${ingredient(item)} · ${amount(item.grams)}`),
    ].join("\n");
    void Share.share({ message }).catch(() => setFailed(true));
  };
  return (
    <Screen
      header={
        <Header
          back={back}
          backLabel={copy.groups.back}
          right={
            items.length ? (
              <IconButton icon={Share2} label={t.share} onPress={share} />
            ) : undefined
          }
        >
          {t.shopping}
        </Header>
      }
      footer={
        items.length ? (
          <>
            <Button label={t.share} variant="outline" onPress={share} />
            {failed && <Text tone="warning">{t.shareFailed}</Text>}
          </>
        ) : undefined
      }
    >
      <Display size={32}>{format(t.week, { range })}</Display>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Button
          label={t.lastWeek}
          variant="ghost"
          disabled={mark.isPending}
          onPress={() => setWeek(offsetDate(week, -7))}
        />
        <Button
          label={t.nextWeek}
          variant="ghost"
          disabled={mark.isPending}
          onPress={() => setWeek(offsetDate(week, 7))}
        />
      </View>
      <Text tone="muted">{format(t.coverage, { days })}</Text>
      {mark.isError && (
        <Text tone="warning" accessibilityRole="alert">
          {t.markFailed}
        </Text>
      )}
      {query.isError ? (
        <>
          <Text tone="warning">{t.loadFailed}</Text>
          <Button label={copy.retry} onPress={() => void query.refetch()} />
        </>
      ) : query.isFetching && !query.data ? (
        <Loading label={t.loading} block />
      ) : items.length ? (
        [...new Set(items.map((item) => item.category))].map((category) => (
          <View key={category} style={{ gap: 8 }}>
            <Label>{categoryLabel(category)}</Label>
            {items
              .filter((item) => item.category === category)
              .map((item) => (
                <Option
                  key={item.id}
                  check
                  title={ingredient(item)}
                  description={amount(item.grams)}
                  selected={item.checked}
                  onPress={() => {
                    if (!mark.isPending)
                      mark.mutate({ food: item.id, checked: !item.checked });
                  }}
                />
              ))}
          </View>
        ))
      ) : (
        <Card>
          <Text>{t.empty}</Text>
          <View style={fill}>
            <Button
              label={diary.menu}
              onPress={() => router.push("/nutricao/cardapio")}
            />
          </View>
        </Card>
      )}
    </Screen>
  );
}
