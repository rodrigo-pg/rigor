import { kg, sessionVolume } from "@rigor/domain";
import { sessionRecords } from "@rigor/domain/records";
import { router, useLocalSearchParams } from "expo-router";
import { X } from "lucide-react-native";
import { useState } from "react";
import { Share, useWindowDimensions, View } from "react-native";
import {
  Button,
  Display,
  fill,
  IconButton,
  Label,
  ProgressSegments,
  row,
  Screen,
  Symbol,
  Text,
} from "../../../ui";
import { workouts } from "../../workout";
export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
export function Recap() {
  const { mes } = useLocalSearchParams<{ mes: string }>();
  const history = workouts((s) => s.history);
  const [step, set] = useState(0);
  const [error, setError] = useState(false);
  const { width } = useWindowDimensions();
  const completed = history.filter(
    (s) => s.completedAt && monthKey(new Date(s.completedAt)) === mes,
  );
  const title = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes ?? "")
    ? new Date(`${mes}-15T12:00:00`).toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
      })
    : "Mês selecionado";
  const data = [
    [String(completed.length), "Treinos concluídos"],
    [
      kg(
        completed.reduce((sum, session) => sum + sessionVolume(session), 0) /
          1000,
      ),
      "Toneladas levantadas",
    ],
    [
      String(
        completed.reduce((sum, session) => sum + session.entries.length, 0),
      ),
      "Séries registradas",
    ],
    [
      String(
        new Set(
          completed.flatMap((session) =>
            session.entries.map((entry) => entry.exerciseId),
          ),
        ).size,
      ),
      "Exercícios diferentes",
    ],
    [
      String(
        completed.reduce(
          (sum, session) => sum + sessionRecords(session, history).length,
          0,
        ),
      ),
      "Recordes de carga",
    ],
  ];
  const current = data[step];
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/progresso");
  return (
    <Screen
      bodyStyle={{ justifyContent: "center", paddingHorizontal: 24 }}
      header={
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          <ProgressSegments step={step + 1} total={5} />
          <View style={row}>
            <Symbol width={28} />
            <Text weight="semibold" style={fill}>
              {title}
            </Text>
            <IconButton label="Fechar" icon={X} onPress={close} />
          </View>
        </View>
      }
      footer={
        completed.length ? (
          <>
            {error && (
              <Text tone="warning">Compartilhamento indisponível.</Text>
            )}
            <View
              style={{
                ...row,
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              {step > 0 && (
                <Button
                  label="Anterior"
                  variant="ghost"
                  onPress={() => set(step - 1)}
                />
              )}
              <Button
                label="Compartilhar"
                variant="outline"
                onPress={() =>
                  void Share.share({
                    message: `Rigor · ${title}\n${data.map(([value, label]) => `${value} ${label?.toLowerCase()}`).join("\n")}`,
                  }).catch(() => setError(true))
                }
              />
              <Button
                label={step === 4 ? "Concluir" : "Próximo"}
                onPress={() => (step === 4 ? close() : set(step + 1))}
              />
            </View>
          </>
        ) : undefined
      }
    >
      {completed.length && current ? (
        <>
          <Label tone="accent">{step + 1} de 5</Label>
          <Display size={Math.min(150, width * 0.35)}>{current[0]}</Display>
          <Display size={48}>{current[1]}</Display>
        </>
      ) : (
        <Text tone="muted">
          Nenhum treino concluído neste mês neste aparelho.
        </Text>
      )}
    </Screen>
  );
}
