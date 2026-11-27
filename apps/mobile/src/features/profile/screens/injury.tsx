import { makeProgram } from "@rigor/domain";
import {
  adaptInjuries,
  type InjuryResponse,
  injuryInterval,
} from "@rigor/domain/injury";
import { regions } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Display,
  Header,
  Label,
  Option,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";

const options = [
  [
    "better",
    "Melhorou bastante",
    "Se houver um exercício compatível, voltamos aos poucos com uma carga menor.",
  ],
  ["same", "Igual", "Mantemos as adaptações por mais duas semanas."],
  [
    "worse",
    "Piorou",
    "Evitamos movimentos relacionados. Procure avaliação profissional.",
  ],
  ["resolved", "Não dói mais", "Remove a restrição para os próximos treinos."],
] as const;
export function InjuryCheckin() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = onboarding((s) => s.profile);
  const injury = profile?.injuries.find(
    (item) => item.region === id && regions.includes(item.region),
  );
  const [answer, choose] = useState<InjuryResponse>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/perfil");
  const save = async () => {
    if (!injury || !profile || !answer || busy) return;
    setBusy(true);
    setError("");
    try {
      if (backendEnabled) {
        const result = await api.v1
          .injuries({ id: injury.region })
          .checkins.post({ answer });
        if (result.error || !result.data || !("program" in result.data))
          throw new Error(
            result.status === 409
              ? "Finalize o treino em andamento ou aguarde o próximo check-in."
              : "Não deu para salvar o check-in.",
          );
        onboarding.getState().finish(result.data.program, result.data.profile);
      } else {
        const active = workouts.getState().active?.session;
        if (active && !active.completedAt && !active.abandonedAt)
          throw new Error("Finalize o treino em andamento antes de responder.");
        if (
          injury.lastCheckInAt &&
          Date.now() - Date.parse(injury.lastCheckInAt) < injuryInterval
        )
          throw new Error(
            "O próximo check-in abre duas semanas após a última resposta.",
          );
        const injuries = adaptInjuries(profile, injury.region, answer).map(
          (item) =>
            item.region === injury.region
              ? { ...item, lastCheckInAt: new Date().toISOString() }
              : item,
        );
        const updated = { ...profile, injuries };
        const currentProgram = onboarding.getState().program;
        onboarding
          .getState()
          .finish(
            answer === "same" && currentProgram
              ? currentProgram
              : makeProgram(updated),
            updated,
          );
      }
      back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não deu para salvar o check-in.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      header={<Header back={back}>Check-in</Header>}
      footer={
        injury ? (
          <Button
            label={busy ? "Salvando…" : "Salvar"}
            disabled={!answer || busy}
            onPress={() => void save()}
          />
        ) : undefined
      }
    >
      <Label tone="accent">A cada 2 semanas</Label>
      {injury ? (
        <>
          <Display size={40}>
            Como está a região: {injury.region}
            {injury.side === "right"
              ? " (direita)"
              : injury.side === "left"
                ? " (esquerda)"
                : ""}
            ?
          </Display>
          <Text tone="muted">
            Seu relato ajusta a seleção de exercícios. Não substitui avaliação
            profissional.
          </Text>
          {options.map(([id, title, description]) => (
            <Option
              key={id}
              title={title}
              description={description}
              selected={answer === id}
              onPress={() => choose(id)}
            />
          ))}
        </>
      ) : (
        <Text tone="muted">Nenhuma restrição encontrada.</Text>
      )}
      {error && (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      )}
    </Screen>
  );
}
