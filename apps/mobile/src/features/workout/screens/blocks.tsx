import { mobilityLibrary } from "@rigor/domain/mobility";
import { exerciseName, exerciseStep, format } from "@rigor/i18n";
import type { Block, Session } from "@rigor/shared-types";
import { HeartPulse, StretchHorizontal } from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Icon,
  Label,
  row,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { command } from "../store";

const h = copy.hybrid;
const item = (id: string) => mobilityLibrary.find((entry) => entry.id === id);
/** Title of a block, e.g. "Cardio leve · Corrida" or "Mobilidade". */
export function blockTitle(block: Block) {
  return block.kind === "mobility"
    ? h.mobility
    : format(
        block.intensity === "intervals" ? h.cardioIntervals : h.cardioEasy,
        { type: h.cardioTypes[block.cardio] },
      );
}
/** One-line guidance for a block. */
export function blockHint(block: Block) {
  return block.kind === "mobility"
    ? format(h.mobilityHint, { count: block.items.length })
    : block.intensity === "intervals"
      ? format(h.intervalsHint, { rounds: block.rounds ?? 6 })
      : h.easyHint;
}
const holdText = (id: string) => {
  const entry = item(id);
  if (!entry) return "";
  return format(entry.sides === 2 ? h.holdSides : h.hold, {
    seconds: entry.holdSec,
  });
};
/** Summary card for a cardio or mobility block (Today, plan preview). */
export function BlockCard({
  block,
  done,
}: {
  block: Block;
  done?: { minutes: number };
}) {
  const names = block.kind === "mobility" ? block.items : [];
  return (
    <Card>
      <View style={row}>
        <Icon
          glyph={block.kind === "mobility" ? StretchHorizontal : HeartPulse}
          tone={block.kind === "mobility" ? "ice" : "accent"}
        />
        <Text weight="semibold" style={fill}>
          {blockTitle(block)}
        </Text>
        <Text size={12} tone={done ? "success" : "muted"}>
          {done
            ? format(h.done, { minutes: done.minutes })
            : format(h.minutes, { minutes: block.minutes })}
        </Text>
      </View>
      <Text size={12} tone="muted">
        {blockHint(block)}
      </Text>
      {names.length > 0 && (
        <Text size={12} tone="muted" numberOfLines={2}>
          {names
            .map((id) => {
              const entry = item(id);
              return entry ? exerciseName(locale, entry) : id;
            })
            .join(" · ")}
        </Text>
      )}
    </Card>
  );
}
/**
 * Logging step for the current block: guidance, then time, optional distance
 * and effort (RPE 1–10). Rendered by the set screen after the lifting part.
 */
export function BlockStep({
  session,
  block,
  header,
}: {
  session: Session;
  block: Block;
  header: (footer: ReactNode, body: ReactNode) => ReactNode;
}) {
  const [minutes, setMinutes] = useState(String(block.minutes));
  const [distance, setDistance] = useState("");
  const [rpe, setRpe] = useState(
    block.kind === "mobility" ? 3 : block.intensity === "intervals" ? 8 : 5,
  );
  const [error, setError] = useState("");
  const save = () => {
    const time = decimal(minutes);
    const km = distance.trim() ? decimal(distance) : undefined;
    if (
      !Number.isInteger(time) ||
      time < 1 ||
      time > 300 ||
      (km !== undefined && !(km > 0 && km <= 300))
    ) {
      setError(h.invalid);
      return;
    }
    try {
      command({
        type: "log_block",
        blockId: block.id,
        minutes: time,
        rpe,
        ...(km !== undefined ? { distanceKm: km } : {}),
      });
      setError("");
    } catch {
      setError(h.invalid);
    }
  };
  const footer = (
    <>
      {error ? (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        label={block.kind === "mobility" ? h.logMobility : h.logCardio}
        onPress={save}
      />
      <Button
        label={h.skip}
        variant="ghost"
        onPress={() => {
          try {
            command({ type: "skip_block", blockId: block.id });
          } catch {
            setError(h.invalid);
          }
        }}
      />
    </>
  );
  const body = (
    <>
      <Label tone={block.kind === "mobility" ? "ice" : "accent"}>
        {format(h.minutes, { minutes: block.minutes })}
      </Label>
      <Display>{blockTitle(block)}</Display>
      <Text tone="muted">{blockHint(block)}</Text>
      {block.kind === "mobility" &&
        block.items.map((id, index) => {
          const entry = item(id);
          if (!entry) return null;
          return (
            <Card key={id}>
              <View style={row}>
                <Display size={22} tone="ice">
                  {index + 1}
                </Display>
                <Text weight="semibold" style={fill}>
                  {exerciseName(locale, entry)}
                </Text>
                <Text size={12} tone="muted">
                  {holdText(id)}
                </Text>
              </View>
              {entry.steps.map((step) => (
                <Text key={step} size={13} tone="muted">
                  {exerciseStep(locale, step)}
                </Text>
              ))}
            </Card>
          );
        })}
      <Card>
        <View style={{ ...row, alignItems: "flex-start" }}>
          <View style={fill}>
            <Field
              label={h.time}
              unit="min"
              keyboardType="number-pad"
              value={minutes}
              onChangeText={setMinutes}
              maxLength={3}
            />
          </View>
          {block.kind === "cardio" && (
            <View style={fill}>
              <Field
                label={h.distance}
                unit="km"
                keyboardType="decimal-pad"
                value={distance}
                onChangeText={setDistance}
                maxLength={6}
              />
            </View>
          )}
        </View>
        <Label>{h.rpe}</Label>
        {[
          [1, 2, 3, 4, 5],
          [6, 7, 8, 9, 10],
        ].map((line) => (
          <View key={line[0]} style={{ ...row, gap: 6 }}>
            {line.map((value) => (
              <View key={value} style={{ flex: 1, flexBasis: 0 }}>
                <Chip
                  label={String(value)}
                  selected={rpe === value}
                  onPress={() => setRpe(value)}
                />
              </View>
            ))}
          </View>
        ))}
        <Text size={12} tone="muted">
          {h.rpeHint}
        </Text>
      </Card>
      {session.day.blocks?.some(
        (other) => other.id !== block.id && !session.blockLogs?.[other.id],
      ) && (
        <Text size={12} tone="muted">
          {session.day.blocks
            .filter(
              (other) =>
                other.id !== block.id && !session.blockLogs?.[other.id],
            )
            .map((other) => format(h.next, { name: blockTitle(other) }))
            .join(" · ")}
        </Text>
      )}
    </>
  );
  return header(footer, body);
}
