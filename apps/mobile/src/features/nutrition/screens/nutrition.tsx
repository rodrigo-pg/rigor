import { kg } from "@rigor/domain";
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
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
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

const names: Record<Mode, string> = {
  surplus: "Superávit leve",
  maintain: "Manter",
  deficit: "Déficit leve",
};
const labels = [
  ["protein", "Proteína"],
  ["carbs", "Carboidrato"],
  ["fat", "Gordura"],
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
            {kg(items[key])} g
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
      header={<Header back={back}>Alimentação</Header>}
      footer={
        targets ? (
          <Button
            label="Continuar"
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
      <Display>{"Comer para\no seu objetivo"}</Display>
      <Text tone="muted">
        Estimativas baseadas no seu peso, treino e objetivo. Não substituem
        orientação nutricional.
      </Text>
      {targets ? (
        <>
          {modes.map((item) => (
            <Option
              key={item}
              title={names[item]}
              description={
                item === "surplus"
                  ? "+250 kcal sobre a manutenção"
                  : item === "deficit"
                    ? "Até −300 kcal da manutenção"
                    : "Estimativa do gasto diário"
              }
              selected={mode === item}
              onPress={() => pick(item)}
            />
          ))}
          <Card>
            <View style={row}>
              <View style={fill}>
                <Label>Dia de treino</Label>
              </View>
              <NumberWithUnit
                value={kg(targets.training.kcal)}
                unit="kcal"
                size={36}
              />
            </View>
            <Metrics items={targets.training} />
            <Text size={12} tone="muted">
              Dia de descanso: {kg(targets.rest.kcal)} kcal.
            </Text>
          </Card>
        </>
      ) : (
        <Card>
          <Text>
            As metas desta versão são estimativas disponíveis apenas para
            adultos com plano de treino.
          </Text>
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
      header={<Header back={back}>Alimentação</Header>}
      footer={
        <>
          {data.update.isError && (
            <Text tone="warning" accessibilityRole="alert">
              Não deu para salvar. Tente de novo.
            </Text>
          )}
          <Button
            label={data.update.isPending ? "Salvando…" : "Salvar e ver meu dia"}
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
      <Display>Do seu jeito</Display>
      <Label>Refeições por dia</Label>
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
      <Label>Restrições</Label>
      <View style={wrap}>
        <Chip
          label="Nenhuma"
          selected={!current.restrictions.length}
          onPress={() => set({ ...draft, restrictions: [] })}
        />
        {["Sem lactose", "Vegetariano", "Sem glúten", "Não como peixe"].map(
          (item) => (
            <Chip
              key={item}
              label={item}
              selected={current.restrictions.includes(item)}
              onPress={() =>
                set({
                  ...draft,
                  restrictions: toggle(current.restrictions, item),
                })
              }
            />
          ),
        )}
      </View>
      <Label>Como você come</Label>
      <View style={wrap}>
        {[
          "Cozinho em casa",
          "Marmita",
          "Restaurante por quilo",
          "Delivery",
        ].map((item) => (
          <Chip
            key={item}
            label={item}
            selected={current.styles.includes(item)}
            onPress={() =>
              set({ ...draft, styles: toggle(current.styles, item) })
            }
          />
        ))}
      </View>
      <Card tone="iceSurface">
        <Toggle
          label="Autorizo usar meus dados para estimar metas e registrar minha alimentação."
          value={consent}
          onChange={setConsent}
        />
        <Text tone="muted" size={12}>
          Opcional. Nenhuma refeição é compartilhada.
        </Text>
      </Card>
      {data.profile && (
        <Card>
          {confirmDelete ? (
            <>
              <Text>
                Isso desativa a alimentação e apaga suas preferências e
                refeições registradas.
              </Text>
              {data.disable.isError && (
                <Text accessibilityRole="alert" tone="warning">
                  Não deu para apagar. Tente novamente.
                </Text>
              )}
              <Button
                label="Confirmar exclusão do diário"
                variant="outline"
                disabled={data.disable.isPending}
                onPress={() =>
                  data.disable.mutate(undefined, {
                    onSuccess: () => router.replace("/hoje/alimentacao"),
                  })
                }
              />
              <Button
                label="Cancelar exclusão"
                variant="ghost"
                disabled={data.disable.isPending}
                onPress={() => setConfirmDelete(false)}
              />
            </>
          ) : (
            <Button
              label="Desativar e apagar diário"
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
  const [training, setTraining] = useState(() =>
    (profile?.days ?? []).includes(new Date().getDay() || 7),
  );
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
        <Display style={fill}>Alimentação</Display>
        <Button
          label="Meta"
          variant="ghost"
          onPress={() => router.push("/nutricao/meta")}
        />
      </View>
      {data.profile && (
        <Button
          label="Revisão semanal"
          variant="outline"
          onPress={() => router.push("/nutricao/semana")}
        />
      )}
      {data.profile && (
        <Button
          label="Ver cardápio"
          variant="outline"
          onPress={() => router.push("/nutricao/cardapio")}
        />
      )}
      {data.profile && (
        <Button
          label="Fotografar refeição"
          variant="outline"
          onPress={() => router.push("/nutricao/camera")}
        />
      )}
      {data.profile && (
        <Button
          label="Buscar por código de barras"
          variant="outline"
          onPress={() => router.push("/nutricao/codigo")}
        />
      )}
      {data.query.isFetching && !data.profile ? (
        <Text tone="muted">Carregando seu dia…</Text>
      ) : data.query.isError ? (
        <>
          <Text accessibilityRole="alert">
            Não deu para carregar seu diário.
          </Text>
          <Button
            label="Tentar de novo"
            onPress={() => {
              void data.query.refetch();
            }}
          />
        </>
      ) : !target ? (
        <Card>
          <Text>Configure a meta para abrir seu diário.</Text>
          <Button
            label="Configurar alimentação"
            onPress={() => router.push("/nutricao/meta")}
          />
        </Card>
      ) : (
        <>
          <View style={row}>
            <Chip
              label="Dia de treino"
              selected={training}
              onPress={() => setTraining(true)}
            />
            <Chip
              label="Descanso"
              selected={!training}
              onPress={() => setTraining(false)}
            />
          </View>
          <Card style={row}>
            <Ring size={104} progress={used.kcal / target.kcal} tone="primary">
              <Display size={30}>
                {kg(Math.abs(target.kcal - used.kcal))}
              </Display>
              <Text size={10} tone="muted">
                {used.kcal > target.kcal ? "kcal acima" : "kcal restantes"}
              </Text>
            </Ring>
            <View style={{ ...fill, gap: 8 }}>
              {labels.map(([key, label]) => (
                <Text key={key} tone="muted" size={12}>
                  {label} · {kg(used[key])} / {kg(target[key])} g
                </Text>
              ))}
            </View>
          </Card>
          <Label>Refeições de hoje</Label>
          {(
            saved?.meals.map((meal) => meal.slot) ??
            mealsForDay(data.profile?.meals ?? 4)
          ).map((item) => {
            const meal = saved?.meals.find((entry) => entry.slot === item);
            return (
              <Card key={item}>
                <View style={row}>
                  <Text weight="semibold" style={fill}>
                    {item}
                  </Text>
                  <Button
                    label="Registrar"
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
                          `${ingredient.name} · ${ingredient.grams} g`,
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
                {meal.slot} · {kg(meal.kcal)} kcal
              </Text>
              <Button
                label="Remover refeição"
                variant="ghost"
                disabled={data.remove.isPending}
                onPress={() => data.remove.mutate(meal.id)}
              />
            </Card>
          ))}
          {data.remove.isError && (
            <Text tone="warning" accessibilityRole="alert">
              Não deu para remover a refeição.
            </Text>
          )}
          {slot ? (
            <Card>
              <Label>Registrar · {slot}</Label>
              <View style={wrap}>
                {slots.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    selected={slot === item}
                    onPress={() => setSlot(item)}
                  />
                ))}
              </View>
              <Field
                label="Nome da refeição"
                maxLength={100}
                value={form.title}
                onChangeText={(title) => setForm({ ...form, title })}
              />
              <Field
                label="Energia"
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
                  {invalid
                    ? "Confira o nome e os valores da refeição."
                    : "Não deu para salvar a refeição."}
                </Text>
              )}
              <Button
                label="Salvar refeição"
                disabled={data.add.isPending}
                onPress={save}
              />
              <Button
                label="Cancelar"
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
