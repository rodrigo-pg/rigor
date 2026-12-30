import { exercises, kg, plateSizes } from "@rigor/domain";
import { exerciseName, format } from "@rigor/i18n";
import { equipment, presets } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { House } from "lucide-react-native";
import { useState } from "react";

import { View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  EmptyState,
  ErrorState,
  Field,
  Header,
  Label,
  ListLink,
  Loading,
  Option,
  row,
  Screen,
  Text,
} from "../../../ui";
import { useTrainingRecords } from "../../progress/api/records";
import {
  defaultGym,
  type GymData,
  type GymItem,
  useGyms,
  useNearbyGym,
} from "../gyms";
import { currentApproxLocation, LocationDenied } from "../location";
import { StackEditor } from "./stack-editor";

const t = copy.gyms;
const names = copy.onboarding.equipment;
const options = copy.onboarding.presets;
type Tab = "equipment" | "plates" | "records";
const tabNames: Record<Tab, string> = {
  equipment: t.tabs[0] ?? "",
  plates: t.tabs[1] ?? "",
  records: t.tabs[2] ?? "",
};
const back = () =>
  router.canGoBack() ? router.back() : router.replace("/perfil");
const toggle = <T,>(list: T[], item: T) =>
  list.includes(item)
    ? list.filter((value) => value !== item)
    : [...list, item];
export function Gyms() {
  const { items, query, action } = useGyms();
  const nearby = useNearbyGym(items);
  const near = nearby.data;
  return (
    <Screen
      header={<Header back={back}>{t.title}</Header>}
      footer={
        <Button
          label={t.add}
          onPress={() => router.push("/perfil/academias/nova")}
        />
      }
    >
      <Display>{t.whereYouTrain}</Display>
      <Text tone="muted">{t.adaptHint}</Text>
      {near && (
        <Card callout>
          <Text weight="semibold">{format(t.nearby, { name: near.name })}</Text>
          <Text tone="muted">{t.nearbyHint}</Text>
          <Button
            label={t.use}
            variant="outline"
            disabled={action.isPending}
            onPress={() =>
              action.mutate(
                { type: "activate", id: near.id },
                { onSuccess: () => void nearby.refetch() },
              )
            }
          />
        </Card>
      )}
      {query.isFetching && !items.length ? (
        <Loading label={t.loading} shape="cards" count={2} />
      ) : query.isError ? (
        <ErrorState
          message={copy.loadError}
          retry={copy.retry}
          onRetry={() => void query.refetch()}
        />
      ) : items.length ? (
        items.map((item) => (
          <Card tone={item.active ? "dangerSurface" : "surface"} key={item.id}>
            <ListLink
              divider={false}
              title={item.name}
              subtitle={`${format(t.summary, { count: item.equipment.length })}${item.active ? t.active : ""}`}
              onPress={() => router.push(`/perfil/academias/${item.id}`)}
            />
          </Card>
        ))
      ) : (
        <EmptyState icon={House} title={copy.emptyStates.gyms} body={t.none} />
      )}
    </Screen>
  );
}
export function Gym() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, action, query } = useGyms();
  const item = items.find((item) => item.id === id);
  const [draft, set] = useState<Partial<GymData>>({});
  const [tab, setTab] = useState<Tab>("equipment");
  const records = useTrainingRecords(
    item?.id,
    Boolean(item && tab === "records"),
  );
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
          stacks: current.stacks,
        },
      },
      { onSuccess: back },
    );
  return (
    <Screen
      header={
        <Header back={back}>{creating ? t.add : (item?.name ?? t.gym)}</Header>
      }
      footer={
        (creating || item) && tab !== "records" ? (
          <Button
            label={t.save}
            onPress={save}
            disabled={name.length < 2 || action.isPending}
          />
        ) : undefined
      }
    >
      {!creating && !item ? (
        query.isFetching ? (
          <Loading label={t.loading} shape="list" count={3} />
        ) : (
          <Text tone="muted">{t.notFound}</Text>
        )
      ) : (
        <>
          <Field
            label={t.name}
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
          <View style={{ ...row, flexWrap: "wrap" }}>
            {(
              [
                "equipment",
                "plates",
                ...(item ? (["records"] as const) : []),
              ] as const
            ).map((value) => (
              <Chip
                key={value}
                label={tabNames[value]}
                selected={tab === value}
                onPress={() => setTab(value)}
              />
            ))}
          </View>
          {tab === "equipment" ? (
            <>
              <StackEditor
                key={id}
                gymId={item?.id}
                gym={current}
                onChange={(stacks) => set((draft) => ({ ...draft, stacks }))}
              />
              {equipment.map((id, i) => (
                <Option
                  key={id}
                  title={names[i] ?? id}
                  check
                  selected={current.equipment.includes(id)}
                  onPress={() =>
                    set({ ...draft, equipment: toggle(current.equipment, id) })
                  }
                />
              ))}
            </>
          ) : tab === "records" ? (
            records.query.isError ? (
              <Button
                variant="outline"
                label={t.retryRecords}
                onPress={() => void records.query.refetch()}
              />
            ) : records.query.isLoading ? (
              <Loading label={t.loadingRecords} shape="list" count={3} />
            ) : records.items.some((record) => record.metric === "heaviest") ? (
              <Card>
                {records.items
                  .filter((record) => record.metric === "heaviest")
                  .map((record) => (
                    <View key={record.exerciseId} style={row}>
                      <Text style={{ flex: 1 }}>
                        {exerciseLabel(record.exerciseId)}
                      </Text>
                      <Text>{kg(record.value)} kg</Text>
                    </View>
                  ))}
              </Card>
            ) : (
              <Text tone="muted">{t.noRecords}</Text>
            )
          ) : (
            <>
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
              <Text size={12} tone="muted">
                {copy.profile.units}
              </Text>
            </>
          )}
          {item && <GymLocation item={item} />}
          {item && !item.active && (
            <>
              <Button
                label={t.use}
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
                label={confirm ? t.confirmDelete : t.delete}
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
              {t.failed}
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

const exerciseLabel = (id: string) => {
  const exercise = exercises.find((item) => item.id === id);
  return exercise ? exerciseName(locale, exercise) : id;
};
function GymLocation({ item }: { item: GymItem }) {
  const { action } = useGyms();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = Boolean(item.location);
  const save = async () => {
    setError("");
    setBusy(true);
    try {
      const location = await currentApproxLocation({ ask: true });
      if (!location) throw new Error();
      await action.mutateAsync({ type: "location", id: item.id, location });
    } catch (cause) {
      setError(
        cause instanceof LocationDenied ? t.locationDenied : t.locationFailed,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Label>{t.location}</Label>
      <Text tone="muted" size={13}>
        {t.locationHint}
      </Text>
      <Text>{saved ? t.locationSaved : t.locationNone}</Text>
      <Button
        label={t.saveLocation}
        variant="outline"
        disabled={busy || action.isPending}
        onPress={() => void save()}
      />
      {saved && (
        <Button
          label={t.removeLocation}
          variant="ghost"
          disabled={busy || action.isPending}
          onPress={() =>
            action.mutate({ type: "location", id: item.id, location: null })
          }
        />
      )}
      {error ? (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Card>
  );
}
