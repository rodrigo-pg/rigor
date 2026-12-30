import {
  type CatalogId,
  catalogFor,
  type SupplementUnit,
  supplementUnits,
  validSupplement,
} from "@rigor/domain/supplements";
import { format } from "@rigor/i18n";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { Check, Pill, Settings2, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, View } from "react-native";
import { haptic } from "../../../lib/haptics";
import { copy, locale } from "../../../lib/i18n";
import {
  AddButton,
  Button,
  Card,
  Chip,
  Display,
  EmptyState,
  Field,
  fill,
  Header,
  Icon,
  IconAction,
  Label,
  ListLink,
  Note,
  row,
  Screen,
  SelectField,
  Text,
  useColors,
} from "../../../ui";
import { showToast } from "../../../ui/snackbar";
import { decimal, onboarding } from "../../onboarding";
import {
  SupplementConsentRequired,
  type SupplementItem,
  useSupplements,
} from "../supplements";
import { GoalRow } from "./goal-row";

const s = copy.supplements;
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  .format;
const reminderHours = [7, 9, 12, 18, 21] as const;
const doseText = (dose: number, unit: SupplementUnit) =>
  `${number(dose)} ${s.units[unit]}`;
const details = (
  item: Pick<SupplementItem, "dose" | "unit" | "reminderHour">,
) =>
  `${doseText(item.dose, item.unit)}${
    item.reminderHour !== undefined
      ? ` · ${format(s.reminderAt, { hour: item.reminderHour })}`
      : ""
  }`;
const back = () =>
  router.canGoBack() ? router.back() : router.replace("/alimentacao");

/** Round check that pops (spring) when it gets checked. */
function CheckDot({ checked }: { checked: boolean }) {
  const c = useColors();
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!checked) return;
    scale.setValue(0.6);
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      tension: 160,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [checked, scale]);
  return (
    <Animated.View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: checked ? 0 : 2,
        borderColor: c.border,
        backgroundColor: checked ? c.success : "transparent",
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale }],
      }}
    >
      {checked && <Icon glyph={Check} tone="onPrimary" size={16} />}
    </Animated.View>
  );
}
/** Today's supplement checklist for the Dieta tab. */
export function SupplementsCard() {
  const { items, toggle } = useSupplements();
  return (
    <Card>
      <View style={row}>
        <Icon glyph={Pill} tone="accent" />
        <View style={fill}>
          <Label>{s.title}</Label>
        </View>
        {items.length > 0 && (
          <IconAction
            label={s.manage}
            icon={Settings2}
            onPress={() => router.push("/nutricao/suplementos")}
          />
        )}
        <AddButton
          label={s.add}
          onPress={() => router.push("/nutricao/suplementos/novo")}
        />
      </View>
      {items.length ? (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.taken }}
            onPress={() => {
              // Checking the last one of the day: success; otherwise a tap.
              const rest = items.filter(
                (other) => other.id !== item.id && !other.taken,
              );
              if (!item.taken && !rest.length) haptic.success();
              else haptic.tap();
              toggle.mutate({ id: item.id, taken: !item.taken });
            }}
            style={({ pressed }) => ({
              ...row,
              gap: 12,
              minHeight: 48,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <CheckDot checked={item.taken} />
            <View style={fill}>
              <Text
                weight="semibold"
                tone={item.taken ? "muted" : "text"}
                style={item.taken ? { textDecorationLine: "line-through" } : {}}
              >
                {item.name}
              </Text>
              <Text size={12} tone="muted">
                {details(item)}
              </Text>
            </View>
          </Pressable>
        ))
      ) : (
        <Text size={13} tone="muted">
          {s.empty}
        </Text>
      )}
      {toggle.isError && (
        <Text size={12} tone="warning" accessibilityRole="alert">
          {s.failed}
        </Text>
      )}
    </Card>
  );
}
/** Home line: how many supplements were checked today. */
export function SupplementsLine() {
  const { items } = useSupplements();
  if (!items.length) return null;
  const done = items.filter((item) => item.taken).length;
  return (
    <GoalRow
      label={s.title}
      done={String(done)}
      target={String(items.length)}
      unit=""
      progress={done / items.length}
      tone="success"
      compact
    />
  );
}
type Draft = {
  name: string;
  dose: string;
  unit: SupplementUnit;
  hour?: number;
};
/** Name, dose, unit and reminder fields shared by "new" and "detail". */
function SupplementFields({
  draft,
  change,
}: {
  draft: Draft;
  change: (next: Partial<Draft>) => void;
}) {
  return (
    <>
      <Field
        label={s.name}
        value={draft.name}
        maxLength={60}
        onChangeText={(name) => change({ name })}
      />
      <Field
        label={s.dose}
        keyboardType="decimal-pad"
        value={draft.dose}
        maxLength={7}
        onChangeText={(dose) => change({ dose })}
      />
      <SelectField
        label={s.unit}
        value={draft.unit}
        options={supplementUnits.map((item) => ({
          value: item,
          label: s.units[item],
        }))}
        onChange={(unit) => change({ unit })}
      />
      <Label>{s.reminder}</Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        <Chip
          label={s.noReminder}
          selected={draft.hour === undefined}
          onPress={() => change({ hour: undefined })}
        />
        {reminderHours.map((value) => (
          <Chip
            key={value}
            label={`${value}h`}
            selected={draft.hour === value}
            onPress={() => change({ hour: value })}
          />
        ))}
      </View>
    </>
  );
}
const parse = (draft: Draft) => ({
  name: draft.name.trim(),
  dose: decimal(draft.dose),
  unit: draft.unit,
  ...(draft.hour !== undefined ? { reminderHour: draft.hour } : {}),
});

/** "Meus suplementos": the list; each one opens its settings. */
export function SupplementsList() {
  const { items } = useSupplements();
  return (
    <Screen
      header={<Header back={back}>{s.title}</Header>}
      footer={
        <Button
          label={s.add}
          onPress={() => router.push("/nutricao/suplementos/novo")}
        />
      }
    >
      <Display>{s.mine}</Display>
      {items.length ? (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {items.map((item, index) => (
            <ListLink
              key={item.id}
              divider={index < items.length - 1}
              glyph={Pill}
              title={item.name}
              subtitle={details(item)}
              onPress={() =>
                router.push({
                  pathname: "/nutricao/suplementos/[id]",
                  params: { id: item.id },
                })
              }
            />
          ))}
        </Card>
      ) : (
        <EmptyState
          icon={Pill}
          title={copy.emptyStates.supplements}
          body={s.empty}
        />
      )}
    </Screen>
  );
}
/** Adds a supplement; the educational catalog shows for adults only. */
export function SupplementNew() {
  const age = onboarding((st) => st.profile?.age);
  const supplements = useSupplements();
  const [draft, setDraft] = useState<Draft>({ name: "", dose: "", unit: "g" });
  const [catalogId, setCatalogId] = useState<CatalogId>();
  const [error, setError] = useState("");
  const change = (next: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...next }));
    if (next.name !== undefined) setCatalogId(undefined);
  };
  const needsConsent =
    supplements.add.error instanceof SupplementConsentRequired;
  const catalog = catalogFor(age);
  const save = () => {
    const item = {
      id: randomUUID(),
      ...parse(draft),
      ...(catalogId ? { catalogId } : {}),
    };
    if (!validSupplement(item)) {
      setError(s.invalid);
      return;
    }
    setError("");
    supplements.add.mutate(item, {
      onSuccess: back,
      onError: (cause) => {
        if (!(cause instanceof SupplementConsentRequired)) setError(s.failed);
      },
    });
  };
  return (
    <Screen
      header={<Header back={back}>{s.title}</Header>}
      footer={
        <>
          {error ? (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          {needsConsent ? (
            <>
              <Text size={13}>{s.consent}</Text>
              <Button
                label={s.allow}
                disabled={supplements.allow.isPending}
                onPress={() =>
                  supplements.allow.mutate(undefined, {
                    onSuccess: () => {
                      supplements.add.reset();
                      save();
                    },
                  })
                }
              />
            </>
          ) : (
            <Button
              label={s.save}
              disabled={supplements.add.isPending}
              onPress={save}
            />
          )}
        </>
      }
    >
      <Display>{s.add}</Display>
      <SupplementFields draft={draft} change={change} />
      {catalog.length > 0 && (
        <>
          <Label>{s.catalogTitle}</Label>
          {catalog.map(({ id, evidence }) => {
            const [title = id, info = ""] = s.catalog[id];
            const selected = catalogId === id;
            return (
              <Card key={id} tone={selected ? "dangerSurface" : "surface"}>
                <View style={row}>
                  <Text weight="semibold" style={fill}>
                    {title}
                  </Text>
                  <Text
                    size={11}
                    tone={evidence === "strong" ? "success" : "muted"}
                  >
                    {s.evidence[evidence]}
                  </Text>
                </View>
                <Text size={13} tone="muted">
                  {info}
                </Text>
                <Button
                  label={s.use}
                  variant="outline"
                  onPress={() => {
                    setDraft((current) => ({
                      ...current,
                      name: title,
                      unit:
                        id === "caffeine"
                          ? "mg"
                          : id === "vitamin-d"
                            ? "UI"
                            : "g",
                    }));
                    setCatalogId(id);
                  }}
                />
              </Card>
            );
          })}
          <Note>{s.disclaimer}</Note>
        </>
      )}
    </Screen>
  );
}
/** One supplement's settings: name, dose, unit, reminder, remove. */
export function SupplementDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const supplements = useSupplements();
  const item = supplements.items.find((entry) => entry.id === id);
  if (!item)
    return (
      <Screen header={<Header back={back}>{s.title}</Header>}>
        <Text tone="muted">
          {supplements.query.isPending ? s.loading : s.missing}
        </Text>
      </Screen>
    );
  return <DetailForm key={item.id} item={item} />;
}
function DetailForm({ item }: { item: SupplementItem }) {
  const supplements = useSupplements();
  const [draft, setDraft] = useState<Draft>({
    name: item.name,
    dose: number(item.dose),
    unit: item.unit,
    hour: item.reminderHour,
  });
  const [error, setError] = useState("");
  const save = () => {
    const changes = parse(draft);
    if (!validSupplement(changes)) {
      setError(s.invalid);
      return;
    }
    setError("");
    supplements.update.mutate(
      { id: item.id, ...changes, reminderHour: changes.reminderHour },
      { onSuccess: back, onError: () => setError(s.failed) },
    );
  };
  return (
    <Screen
      header={<Header back={back}>{s.title}</Header>}
      footer={
        <>
          {error ? (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={{ ...row, gap: 10 }}>
            <View style={fill}>
              <Button
                label={s.remove}
                icon={Trash2}
                variant="danger"
                style={{ minHeight: 56 }}
                disabled={supplements.remove.isPending}
                onPress={() =>
                  // Removes right away; Undo in the snackbar adds it back.
                  supplements.remove.mutate(item.id, {
                    onSuccess: () => {
                      back();
                      showToast(format(s.removed, { name: item.name }), {
                        label: copy.undo,
                        run: () =>
                          supplements.add.mutate({
                            id: randomUUID(),
                            name: item.name,
                            dose: item.dose,
                            unit: item.unit,
                            ...(item.reminderHour !== undefined
                              ? { reminderHour: item.reminderHour }
                              : {}),
                            ...(item.catalogId
                              ? { catalogId: item.catalogId }
                              : {}),
                          }),
                      });
                    },
                    onError: () => setError(s.failed),
                  })
                }
              />
            </View>
            <View style={fill}>
              <Button
                label={s.saveShort}
                style={{ minHeight: 56 }}
                disabled={supplements.update.isPending}
                onPress={save}
              />
            </View>
          </View>
        </>
      }
    >
      <Display>{item.name}</Display>
      <SupplementFields
        draft={draft}
        change={(next) => {
          setDraft((current) => ({ ...current, ...next }));
        }}
      />
    </Screen>
  );
}
