import { rebuildProgram } from "@rigor/domain/creator-plans";
import {
  adaptInjuries,
  type InjuryResponse,
  injuryInterval,
} from "@rigor/domain/injury";
import { format } from "@rigor/i18n";
import { regions } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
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

const t = copy.injury;
const options = (["better", "same", "worse", "resolved"] as const).map(
  (id, i) => [id, t.options[i]?.[0] ?? id, t.options[i]?.[1] ?? ""] as const,
);
const regionName = (region: (typeof regions)[number]) =>
  copy.onboarding.regions[regions.indexOf(region)] ?? region;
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
            result.status === 409 ? t.finishOrWait : t.saveFailed,
          );
        onboarding.getState().finish(result.data.program, result.data.profile);
      } else {
        const active = workouts.getState().active?.session;
        if (active && !active.completedAt && !active.abandonedAt)
          throw new Error(t.finishFirst);
        if (
          injury.lastCheckInAt &&
          Date.now() - Date.parse(injury.lastCheckInAt) < injuryInterval
        )
          throw new Error(t.tooSoon);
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
              : rebuildProgram(currentProgram, updated),
            updated,
          );
      }
      back();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      header={<Header back={back}>{t.title}</Header>}
      footer={
        injury ? (
          <Button
            label={busy ? t.saving : t.save}
            disabled={!answer || busy}
            onPress={() => void save()}
          />
        ) : undefined
      }
    >
      <Label tone="accent">{t.cadence}</Label>
      {injury ? (
        <>
          <Display size={40}>
            {format(t.question, {
              region: regionName(injury.region),
              side:
                injury.side === "right"
                  ? t.right
                  : injury.side === "left"
                    ? t.left
                    : "",
            })}
          </Display>
          <Text tone="muted">{t.disclaimer}</Text>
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
        <Text tone="muted">{t.none}</Text>
      )}
      {error && (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      )}
    </Screen>
  );
}
