import { kg, sessionVolume } from "@rigor/domain";
import { router } from "expo-router";
import { Camera, ChartNoAxesColumn, Heart, Ruler } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { backendEnabled } from "../../../lib/supabase";
import {
  Bars,
  Button,
  Card,
  Display,
  Field,
  fill,
  Header,
  Label,
  ListLink,
  NumberWithUnit,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal, onboarding } from "../../onboarding";
import { workouts } from "../../workout";

import { useWeights } from "../weights";

export { resetMeasures } from "../weights";
export function Progress() {
  const history = workouts((s) => s.history);
  const { items } = useWeights();
  const weight = onboarding((s) => s.profile?.weightKg);
  const volume = history.reduce(
    (total, session) => total + sessionVolume(session),
    0,
  );
  return (
    <Screen tab>
      <Display>Progresso</Display>
      {history[0]?.completedAt && (
        <ListLink
          title="Retrospectiva"
          subtitle="Seu progresso no último mês registrado"
          onPress={() => {
            const date = new Date(history[0]?.completedAt ?? Date.now());
            const mes = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
            router.push({ pathname: "/retrospectiva/[mes]", params: { mes } });
          }}
        />
      )}
      <Card style={row}>
        <Display size={43} tone="accent">
          {history.length}
        </Display>
        <View style={fill}>
          <Text weight="semibold">Treinos concluídos</Text>
          <Text size={12} tone="muted">
            {kg(volume)} kg de volume registrado
          </Text>
        </View>
      </Card>
      <Card>
        <Label>Volume recente</Label>
        {history.length ? (
          <Bars values={history.slice(0, 7).reverse().map(sessionVolume)} />
        ) : (
          <Text tone="muted">
            Conclua um treino para começar a acompanhar seu progresso.
          </Text>
        )}
      </Card>
      <Card>
        <ListLink
          glyph={ChartNoAxesColumn}
          title="Força"
          subtitle="Histórico de cargas registradas"
          onPress={() => router.push("/progresso/forca")}
        />
        <ListLink
          glyph={Heart}
          title="Prontidão"
          subtitle="Sem dados de saúde conectados"
          onPress={() => router.push("/progresso/prontidao")}
        />
        <ListLink
          glyph={Ruler}
          title="Medidas"
          subtitle={
            items[0] || weight
              ? `${kg(items[0]?.value ?? weight ?? 0)} kg`
              : "Nenhuma medida registrada"
          }
          onPress={() => router.push("/progresso/medidas")}
        />
        <ListLink
          glyph={Camera}
          title="Fotos"
          subtitle="Acompanhe sua evolução"
          onPress={() => router.push("/progresso/fotos")}
        />
      </Card>
    </Screen>
  );
}
export function Measures() {
  const [entry, set] = useState("");
  const [error, show] = useState(false);
  const { items, query, save: register, remove } = useWeights();
  const [consent, setConsent] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string>();
  const start = onboarding((s) => s.profile?.weightKg);
  const values = items.length
    ? items
    : start
      ? [{ date: "Peso inicial", value: start }]
      : [];
  const save = () => {
    const value = decimal(entry);
    if (!(value >= 25 && value <= 400)) {
      show(true);
      return;
    }
    if (backendEnabled && !consent) return;
    show(false);
    register.mutate(value, { onSuccess: () => set("") });
  };
  return (
    <Screen header={<Header back={() => router.back()}>Medidas</Header>}>
      <Label>Peso corporal</Label>
      {values[0] && <NumberWithUnit value={kg(values[0].value)} unit="kg" />}
      {values.length > 1 && (
        <Card>
          <Bars
            values={values
              .slice(0, 12)
              .reverse()
              .map((item) => item.value)}
          />
        </Card>
      )}
      <Field
        label="Registrar peso"
        unit="kg"
        keyboardType="decimal-pad"
        value={entry}
        onChangeText={set}
      />
      {error && <Text tone="warning">Informe um peso entre 25 e 400 kg.</Text>}
      {backendEnabled && (
        <>
          <Text tone="muted">
            O peso salvo na conta é usado para acompanhar seu progresso. Se você
            ativou a alimentação, também é usado na revisão semanal. Você pode
            excluir as medidas a qualquer momento.
          </Text>
          <Button
            label={
              consent
                ? "Consentimento confirmado"
                : "Concordo com o uso do peso"
            }
            variant="outline"
            disabled={consent}
            onPress={() => setConsent(true)}
          />
        </>
      )}
      <Button
        label="Salvar medida"
        disabled={register.isPending || (backendEnabled && !consent)}
        onPress={save}
      />
      {(query.isError || register.isError || remove.isError) && (
        <Text tone="warning" accessibilityRole="alert">
          Não deu para sincronizar as medidas. Tente novamente.
        </Text>
      )}
      <Label>Histórico</Label>
      {values.map((item) => (
        <View style={row} key={item.date}>
          <Text style={fill}>
            {item.date === "Peso inicial"
              ? item.date
              : new Date(
                  `${item.date.slice(0, 10)}T12:00:00Z`,
                ).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
          </Text>
          <Text tone="muted">{kg(item.value)} kg</Text>
          {item.date !== "Peso inicial" && (
            <Button
              label={pendingDelete === item.date ? "Confirmar" : "Excluir"}
              variant="ghost"
              disabled={remove.isPending}
              onPress={() => {
                if (pendingDelete === item.date)
                  remove.mutate(item.date, {
                    onSuccess: () => setPendingDelete(undefined),
                  });
                else setPendingDelete(item.date);
              }}
            />
          )}
        </View>
      ))}
    </Screen>
  );
}
export function Strength() {
  const history = workouts((s) => s.history);
  const records = new Map<string, { title: string; load: number }>();
  for (const session of history)
    for (const entry of session.entries) {
      const ex = session.day.exercises.find(
        (item) => item.exercise.id === entry.exerciseId,
      );
      if (ex && entry.loadKg > (records.get(entry.exerciseId)?.load ?? 0))
        records.set(entry.exerciseId, {
          title: ex.exercise.name,
          load: entry.loadKg,
        });
    }
  return (
    <Screen
      header={<Header back={() => router.back()}>Pontuação de força</Header>}
    >
      <Display>Força</Display>
      <Text tone="muted">
        Pontuação de força indisponível. Veja suas maiores cargas registradas.
      </Text>
      {records.size ? (
        <Card>
          {[...records].map(([id, { title, load }]) => (
            <View style={row} key={id}>
              <Text style={fill}>{title}</Text>
              <Text>{kg(load)} kg</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Text tone="muted">Nenhuma carga registrada.</Text>
      )}
    </Screen>
  );
}
export function Readiness() {
  return (
    <Screen header={<Header back={() => router.back()}>Prontidão</Header>}>
      <Display>Prontidão</Display>
      <Card>
        <Text tone="muted">
          A leitura de dados de saúde ainda não foi habilitada. A prontidão é
          uma sugestão, não uma avaliação médica.
        </Text>
      </Card>
    </Screen>
  );
}
