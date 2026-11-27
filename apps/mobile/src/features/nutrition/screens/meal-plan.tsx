import { kg } from "@rigor/domain";
import { mealPlan } from "@rigor/domain/meal-plan";
import { offsetDate } from "@rigor/domain/nutrition-review";
import { router } from "expo-router";
import { ListChecks, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Share, View } from "react-native";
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
  Option,
  row,
  Screen,
  Text,
} from "../../../ui";
import { todayDate } from "..";
import { useMealPlan } from "../plan";
import { mondayOf, useShopping } from "../shopping";

const back = () =>
  router.canGoBack() ? router.back() : router.replace("/hoje/alimentacao");
const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("pt-BR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace(/ de /g, " ")
    .replace(".", "");
export function Menu() {
  const today = todayDate();
  const [date, setDate] = useState(today);
  const { nutrition, target, save, saved } = useMealPlan(date);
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
          right={
            <IconButton
              icon={ListChecks}
              label="Lista de compras"
              onPress={() => router.push("/nutricao/compras")}
            />
          }
        >
          {date === today
            ? "Cardápio de hoje"
            : `Cardápio · ${shortDate(date)}`}
        </Header>
      }
      footer={
        result ? (
          <>
            {save.isError && (
              <Text accessibilityRole="alert" tone="warning">
                Não deu para salvar o cardápio.
              </Text>
            )}
            <Button
              label={save.isPending ? "Salvando…" : "Usar este cardápio"}
              disabled={save.isPending}
              onPress={() =>
                save.mutate(
                  { training: result.training, variants: result.variants },
                  { onSuccess: () => setSavedDate(date) },
                )
              }
            />
            <Button
              label="Gerar outra opção"
              variant="outline"
              disabled={save.isPending}
              onPress={() => shift()}
            />
          </>
        ) : undefined
      }
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Button
          label="Dia anterior"
          variant="ghost"
          disabled={save.isPending}
          onPress={() => {
            setDraft(undefined);
            setDate(offsetDate(date, -1));
          }}
        />
        <Button
          label="Próximo dia"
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
          Cardápio salvo.
        </Text>
      )}
      {result ? (
        <>
          <View style={row}>
            <Chip
              label="Dia de treino"
              selected={selected.training}
              onPress={() => setDraft({ ...selected, training: true })}
            />
            <Chip
              label="Descanso"
              selected={!selected.training}
              onPress={() => setDraft({ ...selected, training: false })}
            />
          </View>
          <Display>
            {selected.training ? "Dia de treino" : "Dia de descanso"}
          </Display>
          <Text tone="muted">
            {kg(result.totals.kcal)} kcal · {kg(result.totals.protein)} g de
            proteína
          </Text>
          {result.meals.map((meal, i) => (
            <ListLink
              key={meal.slot}
              title={`${meal.slot} · ${kg(meal.kcal)} kcal`}
              subtitle={meal.items
                .map((item) => `${item.name} ${item.grams} g`)
                .join(" · ")}
              onPress={() => shift(i)}
            />
          ))}
          <Card tone="iceSurface">
            <Text>
              Toque numa refeição para testar outra combinação. Pesos dos
              alimentos prontos para consumo.
            </Text>
            {!result.closeToTarget && (
              <Text tone="warning">
                Esta combinação ficou fora da faixa da meta. Experimente outra
                opção.
              </Text>
            )}
            <Text size={12} tone="muted">
              Sugestões estimadas, não substituem orientação profissional.
              Confira ingredientes e risco de alergênicos.
            </Text>
          </Card>
        </>
      ) : (
        <Card>
          <Text>
            Configure suas metas e preferências antes de montar o cardápio.
          </Text>
          <Button
            label="Configurar alimentação"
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
    grams >= 1000 ? `${kg(grams / 1000)} kg` : `${grams} g`;
  const share = () => {
    const message = [
      `Rigor · lista de compras · ${range}`,
      ...items
        .filter((item) => !item.checked)
        .map((item) => `${item.name} · ${amount(item.grams)}`),
    ].join("\n");
    void Share.share({ message }).catch(() => setFailed(true));
  };
  return (
    <Screen
      header={
        <Header
          back={back}
          right={
            items.length ? (
              <IconButton
                icon={Share2}
                label="Compartilhar lista"
                onPress={share}
              />
            ) : undefined
          }
        >
          Lista de compras
        </Header>
      }
      footer={
        items.length ? (
          <>
            <Button
              label="Compartilhar lista"
              variant="outline"
              onPress={share}
            />
            {failed && (
              <Text tone="warning">
                Compartilhamento indisponível neste aparelho.
              </Text>
            )}
          </>
        ) : undefined
      }
    >
      <Display size={32}>Semana {range}</Display>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Button
          label="Semana anterior"
          variant="ghost"
          disabled={mark.isPending}
          onPress={() => setWeek(offsetDate(week, -7))}
        />
        <Button
          label="Próxima semana"
          variant="ghost"
          disabled={mark.isPending}
          onPress={() => setWeek(offsetDate(week, 7))}
        />
      </View>
      <Text tone="muted">
        {days} de 7 dias com cardápio salvo. Quantidades em peso preparado.
      </Text>
      {mark.isError && (
        <Text tone="warning" accessibilityRole="alert">
          Não deu para marcar o item. Tente novamente.
        </Text>
      )}
      {query.isError ? (
        <>
          <Text tone="warning">Não deu para carregar a lista.</Text>
          <Button
            label="Tentar novamente"
            onPress={() => void query.refetch()}
          />
        </>
      ) : query.isFetching && !query.data ? (
        <Text tone="muted">Carregando lista…</Text>
      ) : items.length ? (
        [...new Set(items.map((item) => item.category))].map((category) => (
          <View key={category} style={{ gap: 8 }}>
            <Label>{category}</Label>
            {items
              .filter((item) => item.category === category)
              .map((item) => (
                <Option
                  key={item.id}
                  check
                  title={item.name}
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
          <Text>Salve um cardápio para montar a lista de compras.</Text>
          <View style={fill}>
            <Button
              label="Ver cardápio"
              onPress={() => router.push("/nutricao/cardapio")}
            />
          </View>
        </Card>
      )}
    </Screen>
  );
}
