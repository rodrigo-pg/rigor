import {
  type ActivityType,
  activityTypes,
  distanceTypes,
  validActivity,
} from "@rigor/domain/activities";
import { format } from "@rigor/i18n";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Activity } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  EmptyState,
  Field,
  fill,
  Header,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { localDay, useActivities } from "../activities";

const a = copy.activities;
const shortDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** Logs an activity done outside the plan and lists the recent ones. */
export function ActivityScreen() {
  const { items, add, remove } = useActivities();
  const [type, setType] = useState<ActivityType>("run");
  const [ago, setAgo] = useState(0);
  const [minutes, setMinutes] = useState("");
  const [distance, setDistance] = useState("");
  const [rpe, setRpe] = useState(5);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<string>();
  const withDistance = distanceTypes.includes(type);
  const recent = items
    .filter((item) => item.date >= localDay(30))
    .sort((x, y) => y.date.localeCompare(x.date));
  const save = () => {
    const activity = {
      id: randomUUID(),
      type,
      date: localDay(ago),
      minutes: decimal(minutes),
      rpe,
      ...(withDistance && distance.trim()
        ? { distanceKm: decimal(distance) }
        : {}),
    };
    if (!validActivity(activity, localDay())) {
      setError(a.invalid);
      return;
    }
    setError("");
    add.mutate(activity, {
      onSuccess: () =>
        router.canGoBack() ? router.back() : router.replace("/hoje"),
      onError: () => setError(a.failed),
    });
  };
  return (
    <Screen
      header={<Header back={() => router.back()}>{a.title}</Header>}
      footer={
        <>
          {error ? (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button
            label={add.isPending ? a.saving : a.save}
            disabled={add.isPending}
            onPress={save}
          />
        </>
      }
    >
      <Display>{a.title}</Display>
      <Text tone="muted">{a.lead}</Text>
      <Label>{a.type}</Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {activityTypes.map((item) => (
          <Chip
            key={item}
            label={a.types[item]}
            selected={type === item}
            onPress={() => setType(item)}
          />
        ))}
      </View>
      <Label>{a.when}</Label>
      <View style={{ ...row, gap: 6 }}>
        {[a.today, a.yesterday, a.twoDays].map((label, index) => (
          <View key={label} style={fill}>
            <Chip
              label={label}
              selected={ago === index}
              onPress={() => setAgo(index)}
            />
          </View>
        ))}
      </View>
      <View style={{ ...row, alignItems: "flex-start" }}>
        <View style={fill}>
          <Field
            label={a.minutes}
            unit="min"
            keyboardType="number-pad"
            value={minutes}
            onChangeText={setMinutes}
            maxLength={3}
          />
        </View>
        {withDistance && (
          <View style={fill}>
            <Field
              label={a.distance}
              unit="km"
              keyboardType="decimal-pad"
              value={distance}
              onChangeText={setDistance}
              maxLength={6}
            />
          </View>
        )}
      </View>
      <Label>{a.rpe}</Label>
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
        {a.rpeHint}
      </Text>
      <Label>{a.recent}</Label>
      {recent.length ? (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {recent.map((item) => (
            <View key={item.id} style={{ ...row, minHeight: 56 }}>
              <View style={fill}>
                <Text weight="semibold">
                  {a.types[item.type]} · {shortDate(item.date)}
                </Text>
                <Text size={12} tone="muted">
                  {format(a.item, { minutes: item.minutes, rpe: item.rpe })}
                  {item.distanceKm
                    ? ` · ${item.distanceKm.toLocaleString(locale, { maximumFractionDigits: 2 })} km`
                    : ""}
                </Text>
              </View>
              <Button
                label={removing === item.id ? a.confirmRemove : a.remove}
                variant={removing === item.id ? "danger" : "ghost"}
                onPress={() => {
                  if (removing !== item.id) setRemoving(item.id);
                  else
                    remove.mutate(item.id, {
                      onSuccess: () => setRemoving(undefined),
                    });
                }}
              />
            </View>
          ))}
        </Card>
      ) : (
        <EmptyState
          icon={Activity}
          title={copy.emptyStates.activities}
          body={a.empty}
        />
      )}
    </Screen>
  );
}
