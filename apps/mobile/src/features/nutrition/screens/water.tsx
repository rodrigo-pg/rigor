import { waterLogLimits } from "@rigor/domain/water";
import { format } from "@rigor/i18n";
import { Droplet, Undo2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Field,
  fill,
  Icon,
  IconAction,
  Label,
  ProgressBar,
  row,
  Text,
  Toggle,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { useWater, WaterConsentRequired } from "../water";

const w = copy.water;
const liters = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  .format;
const L = (ml: number) => liters(ml / 1000);

/** Water card for the Dieta tab: progress, quick buttons, undo, reminder. */
export function WaterCard() {
  const water = useWater();
  const [other, setOther] = useState<string>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<number>();
  const needsConsent = water.add.error instanceof WaterConsentRequired;
  const log = (ml: number) => {
    if (!(ml >= waterLogLimits.min && ml <= waterLogLimits.max)) {
      setError(w.invalid);
      return;
    }
    setError("");
    setPending(ml);
    water.add.mutate(ml, {
      onSuccess: () => {
        setOther(undefined);
        setPending(undefined);
      },
      onError: (cause) => {
        if (!(cause instanceof WaterConsentRequired)) {
          setError(w.failed);
          setPending(undefined);
        }
      },
    });
  };
  return (
    <Card>
      <View style={row}>
        <Icon glyph={Droplet} tone="ice" />
        <View style={fill}>
          <Label>{w.title}</Label>
        </View>
        <Text weight="semibold">
          {format(w.progress, {
            done: L(water.totalMl),
            target: L(water.target),
          })}
        </Text>
        {water.items.length > 0 && !needsConsent && (
          <IconAction
            label={w.undo}
            icon={Undo2}
            disabled={water.undo.isPending}
            onPress={() => water.undo.mutate()}
          />
        )}
      </View>
      <ProgressBar
        progress={water.totalMl / water.target}
        tone={water.totalMl >= water.target ? "success" : "ice"}
        height={8}
      />
      {needsConsent ? (
        <>
          <Text size={13}>{w.consent}</Text>
          <Button
            label={w.allow}
            disabled={water.allow.isPending}
            onPress={() =>
              water.allow.mutate(undefined, {
                onSuccess: () => {
                  water.add.reset();
                  if (pending) log(pending);
                },
              })
            }
          />
        </>
      ) : (
        <>
          <View style={{ ...row, gap: 8 }}>
            {(
              [
                [w.glass, 250],
                [w.bottle, 500],
              ] as const
            ).map(([label, ml]) => (
              <View key={ml} style={{ flex: 1, flexBasis: 0 }}>
                <Button
                  label={label}
                  variant="outline"
                  disabled={water.add.isPending}
                  onPress={() => log(ml)}
                />
              </View>
            ))}
            <View style={{ flex: 1, flexBasis: 0 }}>
              <Button
                label={w.other}
                variant="outline"
                onPress={() => setOther(other === undefined ? "" : undefined)}
              />
            </View>
          </View>
          {other !== undefined && (
            <View style={{ ...row, alignItems: "flex-end" }}>
              <View style={fill}>
                <Field
                  label={w.amount}
                  unit="ml"
                  keyboardType="number-pad"
                  value={other}
                  onChangeText={setOther}
                  maxLength={4}
                />
              </View>
              <Button label={w.add} onPress={() => log(decimal(other))} />
            </View>
          )}
        </>
      )}
      {error ? (
        <Text size={12} tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {backendEnabled && !needsConsent && water.items.length > 0 && (
        <Toggle
          label={w.reminder}
          value={water.reminderOn}
          onChange={(on) => water.reminder.mutate(on)}
        />
      )}
      <Text size={11} tone="muted">
        {w.targetHint}
      </Text>
    </Card>
  );
}
/** One-line water progress for the home summary. */
export function WaterLine() {
  const water = useWater();
  return (
    <View style={{ gap: 4 }}>
      <Text size={12} tone="muted">
        {format(w.line, {
          done: L(water.totalMl),
          target: L(water.target),
        })}
      </Text>
      <ProgressBar
        progress={water.totalMl / water.target}
        tone="ice"
        height={5}
      />
    </View>
  );
}
