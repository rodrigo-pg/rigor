import {
  type CatalogId,
  catalogFor,
  type SupplementUnit,
  supplementUnits,
  validSupplement,
} from "@rigor/domain/supplements";
import { format } from "@rigor/i18n";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Check, Pill } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import {
  AddButton,
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Icon,
  Label,
  row,
  Screen,
  Text,
  useColors,
} from "../../../ui";
import { decimal, onboarding } from "../../onboarding";
import { SupplementConsentRequired, useSupplements } from "../supplements";

const s = copy.supplements;
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  .format;
const reminderHours = [7, 9, 12, 18, 21] as const;
const doseText = (dose: number, unit: SupplementUnit) =>
  `${number(dose)} ${s.units[unit]}`;

/** Today's supplement checklist for the Dieta tab. */
export function SupplementsCard() {
  const { items, toggle } = useSupplements();
  const c = useColors();
  return (
    <Card>
      <View style={row}>
        <Icon glyph={Pill} tone="accent" />
        <View style={fill}>
          <Label>{s.title}</Label>
        </View>
        {/* "+" keeps the header on one line; the screen also manages. */}
        <AddButton
          label={items.length ? s.manage : s.add}
          onPress={() => router.push("/nutricao/suplementos")}
        />
      </View>
      {items.length ? (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.taken }}
            onPress={() => toggle.mutate({ id: item.id, taken: !item.taken })}
            style={({ pressed }) => ({
              ...row,
              gap: 12,
              minHeight: 48,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                borderWidth: item.taken ? 0 : 2,
                borderColor: c.border,
                backgroundColor: item.taken ? c.success : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {item.taken && <Icon glyph={Check} tone="onPrimary" size={16} />}
            </View>
            <View style={fill}>
              <Text weight="semibold">{item.name}</Text>
              <Text size={12} tone="muted">
                {doseText(item.dose, item.unit)}
                {item.reminderHour !== undefined
                  ? ` · ${format(s.reminderAt, { hour: item.reminderHour })}`
                  : ""}
              </Text>
            </View>
          </Pressable>
        ))
      ) : (
        <Text size={13} tone="muted">
          {s.empty}
        </Text>
      )}
    </Card>
  );
}
/** Home line: how many supplements were checked today. */
export function SupplementsLine() {
  const { items } = useSupplements();
  if (!items.length) return null;
  return (
    <Text size={12} tone="muted">
      {format(s.line, {
        done: items.filter((item) => item.taken).length,
        total: items.length,
      })}
    </Text>
  );
}
/** Add and manage supplements, with the educational catalog for adults. */
export function SupplementsScreen() {
  const age = onboarding((st) => st.profile?.age);
  const supplements = useSupplements();
  const [catalogId, setCatalogId] = useState<CatalogId>();
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [unit, setUnit] = useState<SupplementUnit>("g");
  const [hour, setHour] = useState<number>();
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<string>();
  const needsConsent =
    supplements.add.error instanceof SupplementConsentRequired;
  const catalog = catalogFor(age);
  const save = () => {
    const item = {
      id: randomUUID(),
      name: name.trim(),
      dose: decimal(dose),
      unit,
      ...(hour !== undefined ? { reminderHour: hour } : {}),
      ...(catalogId ? { catalogId } : {}),
    };
    if (!validSupplement(item)) {
      setError(s.invalid);
      return;
    }
    setError("");
    supplements.add.mutate(item, {
      onSuccess: () => {
        setName("");
        setDose("");
        setHour(undefined);
        setCatalogId(undefined);
      },
      onError: (cause) => {
        if (!(cause instanceof SupplementConsentRequired)) setError(s.failed);
      },
    });
  };
  return (
    <Screen
      header={<Header back={() => router.back()}>{s.title}</Header>}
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
      {supplements.items.length > 0 && (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {supplements.items.map((item) => (
            <View key={item.id} style={{ ...row, minHeight: 52 }}>
              <View style={fill}>
                <Text weight="semibold">{item.name}</Text>
                <Text size={12} tone="muted">
                  {doseText(item.dose, item.unit)}
                </Text>
              </View>
              <Button
                label={removing === item.id ? s.confirmRemove : s.remove}
                variant={removing === item.id ? "danger" : "ghost"}
                onPress={() => {
                  if (removing !== item.id) setRemoving(item.id);
                  else
                    supplements.remove.mutate(item.id, {
                      onSuccess: () => setRemoving(undefined),
                    });
                }}
              />
            </View>
          ))}
        </Card>
      )}
      <Field
        label={s.name}
        value={name}
        maxLength={60}
        onChangeText={(value) => {
          setName(value);
          setCatalogId(undefined);
        }}
      />
      <Field
        label={s.dose}
        keyboardType="decimal-pad"
        value={dose}
        maxLength={7}
        onChangeText={setDose}
      />
      <Label>{s.unit}</Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {supplementUnits.map((item) => (
          <Chip
            key={item}
            label={s.units[item]}
            selected={unit === item}
            onPress={() => setUnit(item)}
          />
        ))}
      </View>
      <Label>{s.reminder}</Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        <Chip
          label={s.noReminder}
          selected={hour === undefined}
          onPress={() => setHour(undefined)}
        />
        {reminderHours.map((value) => (
          <Chip
            key={value}
            label={`${value}h`}
            selected={hour === value}
            onPress={() => setHour(value)}
          />
        ))}
      </View>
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
                  variant="ghost"
                  onPress={() => {
                    setCatalogId(id);
                    setName(title);
                    setUnit(
                      id === "caffeine"
                        ? "mg"
                        : id === "vitamin-d"
                          ? "UI"
                          : "g",
                    );
                  }}
                />
              </Card>
            );
          })}
          <Text size={12} tone="muted">
            {s.disclaimer}
          </Text>
        </>
      )}
    </Screen>
  );
}
