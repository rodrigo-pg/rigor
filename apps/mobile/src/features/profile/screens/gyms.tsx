import { kg, plateSizes } from "@rigor/domain";
import { equipment, presets } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  Header,
  ListLink,
  Option,
  row,
  Screen,
  Text,
} from "../../../ui";
import { defaultGym, type GymData, useGyms } from "../gyms";

const names = [
  "Barra olímpica",
  "Halteres",
  "Banco",
  "Elásticos",
  "Rack",
  "Leg press 45°",
  "Puxador alto",
  "Polia",
  "Cadeira flexora",
  "Cadeira extensora",
  "Smith",
];
const options = ["Academia completa", "Academia pequena", "Em casa"];
const back = () =>
  router.canGoBack() ? router.back() : router.replace("/perfil");
const toggle = <T,>(list: T[], item: T) =>
  list.includes(item)
    ? list.filter((value) => value !== item)
    : [...list, item];
export function Gyms() {
  const { items, query } = useGyms();
  return (
    <Screen
      header={<Header back={back}>Academias</Header>}
      footer={
        <Button
          label="Adicionar academia"
          onPress={() => router.push("/perfil/academias/nova")}
        />
      }
    >
      <Display>Onde você treina</Display>
      <Text tone="muted">
        O treino se adapta aos equipamentos e anilhas da academia ativa.
      </Text>
      {query.isFetching && !items.length ? (
        <Text>Carregando…</Text>
      ) : query.isError ? (
        <Button
          label="Tentar de novo"
          variant="outline"
          onPress={() => void query.refetch()}
        />
      ) : items.length ? (
        items.map((item) => (
          <Card tone={item.active ? "dangerSurface" : "surface"} key={item.id}>
            <ListLink
              title={item.name}
              subtitle={`${item.equipment.length} equipamentos${item.active ? " · ativa" : ""}`}
              onPress={() => router.push(`/perfil/academias/${item.id}`)}
            />
          </Card>
        ))
      ) : (
        <Text tone="muted">Nenhuma academia cadastrada.</Text>
      )}
    </Screen>
  );
}
export function Gym() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, action, query } = useGyms();
  const item = items.find((item) => item.id === id);
  const [draft, set] = useState<Partial<GymData>>({});
  const [tab, setTab] = useState<"Equipamentos" | "Anilhas">("Equipamentos");
  const [confirm, setConfirm] = useState(false);
  const current = { ...defaultGym("", "full"), ...item, ...draft };
  const name = current.name.trim();
  const creating = id === "nova";
  const save = () =>
    action.mutate(
      {
        type: "save",
        id: creating ? undefined : id,
        data: {
          name,
          preset: current.preset,
          equipment: current.equipment,
          plates: current.plates,
        },
      },
      { onSuccess: back },
    );
  return (
    <Screen
      header={
        <Header back={back}>
          {creating ? "Adicionar academia" : (item?.name ?? "Academia")}
        </Header>
      }
      footer={
        creating || item ? (
          <Button
            label="Salvar academia"
            onPress={save}
            disabled={name.length < 2 || action.isPending}
          />
        ) : undefined
      }
    >
      {!creating && !item ? (
        <Text tone="muted">
          {query.isFetching ? "Carregando…" : "Academia não encontrada."}
        </Text>
      ) : (
        <>
          <Field
            label="Nome da academia"
            value={current.name}
            onChangeText={(name) => set({ ...draft, name })}
            maxLength={80}
          />
          {creating && (
            <View style={{ ...row, flexWrap: "wrap" }}>
              {presets.map((preset, i) => (
                <Chip
                  key={preset}
                  label={options[i] ?? preset}
                  selected={preset === current.preset}
                  onPress={() => set(defaultGym(current.name, preset))}
                />
              ))}
            </View>
          )}
          <View style={row}>
            {(["Equipamentos", "Anilhas"] as const).map((value) => (
              <Chip
                key={value}
                label={value}
                selected={tab === value}
                onPress={() => setTab(value)}
              />
            ))}
          </View>
          {tab === "Equipamentos" ? (
            equipment.map((id, i) => (
              <Option
                key={id}
                title={names[i] ?? id}
                check
                selected={current.equipment.includes(id)}
                onPress={() =>
                  set({ ...draft, equipment: toggle(current.equipment, id) })
                }
              />
            ))
          ) : (
            <View style={{ ...row, flexWrap: "wrap" }}>
              {plateSizes.map((value) => (
                <Chip
                  key={value}
                  label={`${kg(value)} kg`}
                  selected={current.plates.includes(value)}
                  onPress={() =>
                    set({ ...draft, plates: toggle(current.plates, value) })
                  }
                />
              ))}
            </View>
          )}
          {item && !item.active && (
            <>
              <Button
                label="Usar esta academia"
                variant="outline"
                disabled={action.isPending}
                onPress={() =>
                  action.mutate(
                    { type: "activate", id: item.id },
                    { onSuccess: back },
                  )
                }
              />
              <Button
                label={confirm ? "Confirmar exclusão" : "Excluir academia"}
                variant="ghost"
                disabled={action.isPending}
                onPress={() => {
                  if (confirm)
                    action.mutate(
                      { type: "delete", id: item.id },
                      { onSuccess: back },
                    );
                  else setConfirm(true);
                }}
              />
            </>
          )}
          {action.isError && (
            <Text tone="warning" accessibilityRole="alert">
              Não deu para concluir. Confira se há um treino em andamento ou se
              os equipamentos são compatíveis.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}
