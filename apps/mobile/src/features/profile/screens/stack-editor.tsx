import { normalizeStack, stackEquipment } from "@rigor/domain/stack";
import { format } from "@rigor/i18n";
import type { StackValues } from "@rigor/shared-types";
import { equipment } from "@rigor/shared-types";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Camera } from "lucide-react-native";
import { useState } from "react";
import { Platform, View } from "react-native";
import { api } from "../../../lib/api";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Chip,
  Field,
  Label,
  ListLink,
  row,
  Text,
} from "../../../ui";
import type { GymData } from "../gyms";

const t = copy.gyms;
const machineName = (id: Machine) =>
  copy.onboarding.equipment[equipment.indexOf(id)] ?? id;
const labels = {
  pulldown: machineName("pulldown"),
  cable: machineName("cable"),
  leg_curl: machineName("leg_curl"),
  leg_extension: machineName("leg_extension"),
};
type Machine = "pulldown" | "cable" | "leg_curl" | "leg_extension";
export function StackEditor({
  gymId,
  gym,
  onChange,
}: {
  gymId?: string;
  gym: GymData;
  onChange: (stacks: StackValues) => void;
}) {
  const machines = stackEquipment.filter((piece) =>
    gym.equipment.includes(piece),
  );
  const [machine, setMachine] = useState<Machine>();
  const [showScan, setShowScan] = useState(false);
  const [unit, setUnit] = useState<"kg" | "lb" | "unknown">("kg");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = machine && machines.includes(machine) ? machine : undefined;
  function open(piece: Machine) {
    setMachine(piece);
    setUnit("kg");
    setText(gym.stacks?.[piece]?.join("; ") ?? "");
    setMessage("");
  }
  async function scan(camera: boolean) {
    if (!gymId || !active || busy) return;
    setBusy(true);
    setMessage("");
    let temporary: string | undefined;
    try {
      if (
        camera &&
        !(await ImagePicker.requestCameraPermissionsAsync()).granted
      ) {
        setMessage(t.cameraDenied);
        return;
      }
      const input = camera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            exif: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            exif: false,
          });
      const asset = input.assets?.[0];
      if (!asset) return;
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1500)
        context.resize(
          asset.width >= asset.height ? { width: 1500 } : { height: 1500 },
        );
      const image = await (await context.renderAsync()).saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.75,
        base64: true,
      });
      temporary = image.uri;
      if (!image.base64 || image.base64.length > 950000) {
        setMessage(t.smallerPhoto);
        return;
      }
      const result = await api.v1
        .gyms({ id: gymId })
        ["stack-scans"].post({ jpeg: image.base64, consent: "v1" });
      if (result.error || !result.data || !("values" in result.data))
        throw new Error();
      if (!result.data.values.length) {
        setMessage(t.noValues);
        return;
      }
      setUnit(result.data.unit);
      setText(result.data.values.join("; "));
      setShowScan(false);
      setMessage(t.checkValues);
    } catch {
      setMessage(t.scanFailed);
    } finally {
      if (temporary && Platform.OS !== "web") {
        try {
          new File(temporary).delete();
        } catch {
          /* cache já removido */
        }
      }
      setBusy(false);
    }
  }
  function apply() {
    if (!active || unit === "unknown") return;
    const raw = text.trim();
    const values = raw
      ? normalizeStack(
          raw
            .split(/[;\n]+/)
            .map((value) => Number(value.trim().replace(",", "."))),
          unit,
        )
      : [];
    if (raw && !values.length) {
      setMessage(t.invalidValues);
      return;
    }
    const stacks = { ...gym.stacks };
    if (values.length) stacks[active] = values;
    else delete stacks[active];
    onChange(stacks);
    setMachine(undefined);
    setShowScan(false);
    setMessage(t.saveToApply);
  }
  if (!machines.length) return null;
  return (
    <>
      {backendEnabled && gymId && (
        <Card tone="iceSurface">
          <ListLink
            glyph={Camera}
            title={t.scanTitle}
            subtitle={t.scanHint}
            onPress={() => {
              if (!busy) {
                open(active ?? machines[0] ?? "pulldown");
                setShowScan(true);
              }
            }}
          />
        </Card>
      )}
      {machines.map((piece) => {
        const values = gym.stacks?.[piece];
        return (
          <ListLink
            key={piece}
            title={labels[piece]}
            subtitle={
              values?.length
                ? format(t.stackRange, {
                    from: values[0]?.toLocaleString(locale) ?? "",
                    to: values.at(-1)?.toLocaleString(locale) ?? "",
                    count: values.length,
                  })
                : t.configure
            }
            onPress={() => {
              if (!busy) {
                open(piece);
                setShowScan(false);
              }
            }}
          />
        );
      })}
      {active && (
        <Card>
          <Label>{labels[active]}</Label>
          {showScan && (
            <>
              <View style={{ ...row, flexWrap: "wrap" }}>
                {machines.map((piece) => (
                  <Chip
                    key={piece}
                    label={labels[piece]}
                    selected={active === piece}
                    onPress={() => {
                      if (!busy) open(piece);
                    }}
                  />
                ))}
              </View>
              <Text tone="muted">{t.scanConsent}</Text>
              <Button
                label={busy ? t.reading : t.choosePhoto}
                disabled={busy}
                onPress={() => void scan(false)}
              />
              {Platform.OS !== "web" && (
                <Button
                  variant="outline"
                  label={t.openCamera}
                  disabled={busy}
                  onPress={() => void scan(true)}
                />
              )}
            </>
          )}
          <View style={row}>
            {(["kg", "lb"] as const).map((value) => (
              <Chip
                key={value}
                label={value}
                selected={unit === value}
                onPress={() => {
                  if (!busy) setUnit(value);
                }}
              />
            ))}
          </View>
          {unit === "unknown" && <Text tone="warning">{t.pickUnit}</Text>}
          <Field
            label={t.values}
            value={text}
            onChangeText={setText}
            editable={!busy}
            placeholder="5; 10; 12,5"
            maxLength={1100}
          />
          <Button
            label={t.confirmValues}
            disabled={busy || unit === "unknown"}
            onPress={apply}
          />
        </Card>
      )}
      {!!message && (
        <Text accessibilityRole="alert" tone="muted">
          {message}
        </Text>
      )}
    </>
  );
}
