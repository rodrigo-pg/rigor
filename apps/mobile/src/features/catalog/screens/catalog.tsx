import { canUse, e1rm, exercises, kg } from "@rigor/domain";
import { router, useLocalSearchParams } from "expo-router";
import { Dumbbell, Play, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  Header,
  Label,
  ListLink,
  NumberWithUnit,
  Placeholder,
  row,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";

const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function Library() {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const [only, setOnly] = useState(false);
  const profile = onboarding((s) => s.profile);
  const result = exercises.filter(
    (ex) =>
      (muscle === "Todos" || ex.muscle === muscle) &&
      normalize(ex.name).includes(normalize(query.trim())) &&
      (!only || Boolean(profile && canUse(ex, profile))),
  );
  return (
    <Screen tab>
      <Display>Treinos</Display>
      <View style={row}>
        <Chip
          label="Exercícios"
          selected
          onPress={() => router.replace("/treinos")}
        />
        <Chip
          label="Planos"
          selected={false}
          onPress={() => router.push("/treinos/planos")}
        />
      </View>
      <Field
        label="Buscar exercícios"
        placeholder="Ex.: agachamento"
        value={query}
        onChangeText={setQuery}
      />
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {[
          "Todos",
          "Pernas",
          "Costas",
          "Peito",
          "Ombros",
          "Braços",
          "Posterior",
        ].map((name) => (
          <Chip
            key={name}
            label={name}
            selected={muscle === name}
            onPress={() => setMuscle(name)}
          />
        ))}
      </View>
      {profile && (
        <Chip
          label="Só da minha academia"
          selected={only}
          onPress={() => setOnly(!only)}
        />
      )}
      <View>
        {result.length ? (
          result.map((ex) => (
            <ListLink
              key={ex.id}
              glyph={Play}
              title={ex.name}
              subtitle={`${ex.muscle} · ${ex.loadKind === "body" ? "Peso do corpo" : ex.loadKind === "bar" ? "Barra" : ex.loadKind === "stack" ? "Máquina" : "Halteres"}`}
              onPress={() => router.push(`/treinos/exercicio/${ex.id}`)}
            />
          ))
        ) : (
          <Text tone="muted">Nenhum exercício com esses filtros.</Text>
        )}
      </View>
    </Screen>
  );
}
export function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = exercises.find((item) => item.id === id);
  const [tab, setTab] = useState("Execução");
  const history = workouts((s) => s.history);
  const entries = history.flatMap((session) =>
    session.entries.filter((entry) => entry.exerciseId === id),
  );
  return (
    <Screen header={<Header back={() => router.back()} />}>
      {ex ? (
        <>
          <Placeholder label="Vídeo não disponível" height={206} />
          <Display>{ex.name}</Display>
          <Text tone="muted">{ex.muscle}</Text>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {["Execução", "Seu histórico", "Variações"].map((label) => (
              <Chip
                key={label}
                label={label}
                selected={label === tab}
                onPress={() => setTab(label)}
              />
            ))}
          </View>
          {tab === "Execução" ? (
            <>
              {ex.steps.map((step, i) => (
                <View key={step} style={row}>
                  <Display size={25} tone="accent">
                    {i + 1}
                  </Display>
                  <Text style={{ flex: 1 }}>{step}</Text>
                </View>
              ))}
              <Card tone="iceSurface" style={row}>
                <Sparkles size={18} />
                <Text>
                  O vídeo instrutivo e a análise por câmera ainda não estão
                  disponíveis.
                </Text>
              </Card>
            </>
          ) : tab === "Variações" ? (
            exercises
              .filter((x) => x.id !== id && x.pattern === ex.pattern)
              .map((x) => (
                <ListLink
                  key={x.id}
                  title={x.name}
                  onPress={() => router.push(`/treinos/exercicio/${x.id}`)}
                />
              ))
          ) : entries.length ? (
            <NumberWithUnit
              value={kg(
                Math.max(
                  ...entries.map((entry) => e1rm(entry.loadKg, entry.reps)),
                ),
              )}
              unit="kg · carga estimada"
            />
          ) : (
            <Text tone="muted">Nenhuma série registrada neste exercício.</Text>
          )}
        </>
      ) : (
        <Text tone="muted">Exercício não encontrado.</Text>
      )}
    </Screen>
  );
}
export function Plans() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  return (
    <Screen tab>
      <Display>Treinos</Display>
      <View style={row}>
        <Chip
          label="Exercícios"
          selected={false}
          onPress={() => router.replace("/treinos")}
        />
        <Chip
          label="Planos"
          selected
          onPress={() => router.replace("/treinos/planos")}
        />
      </View>
      <Label>Recomendado para você</Label>
      {program ? (
        <Card>
          <Label tone="success">Seu plano atual</Label>
          <Display size={28}>{program.name}</Display>
          <Text tone="muted">
            {program.days.length} dias · {profile?.durationMin} min ·{" "}
            {program.weeks} semanas
          </Text>
          <ListLink
            glyph={Dumbbell}
            title="Ver treino atual"
            onPress={() => router.push("/hoje")}
          />
        </Card>
      ) : (
        <Button
          label="Montar meu plano"
          onPress={() => router.push("/objetivo")}
        />
      )}
      <Label>De criadores</Label>
      <Card>
        <Text tone="muted">Ainda não há planos de criadores disponíveis.</Text>
      </Card>
    </Screen>
  );
}
