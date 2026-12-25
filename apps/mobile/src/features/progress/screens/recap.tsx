import { kg } from "@rigor/domain";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { X } from "lucide-react-native";
import { type ComponentRef, useRef, useState } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { track } from "../../../lib/analytics";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Display,
  fill,
  IconButton,
  Label,
  Loading,
  ProgressSegments,
  row,
  Screen,
  Symbol,
  Text,
  useColors,
} from "../../../ui";
import { useRecap } from "../api/recap";

const t = copy.recap;
export function Recap() {
  const { mes } = useLocalSearchParams<{ mes: string }>();
  const { recap, valid, query, premium, loading } = useRecap(mes ?? "");
  const [step, set] = useState(0);
  const [error, setError] = useState(false);
  const [sharing, setSharing] = useState(false);
  const slide = useRef<ComponentRef<typeof View>>(null);
  const colors = useColors();
  const { width } = useWindowDimensions();
  const title = valid
    ? new Date(`${mes}-15T12:00:00`).toLocaleDateString(locale, {
        month: "long",
        year: "numeric",
      })
    : t.selectedMonth;
  const data = [
    [String(recap?.workouts ?? 0), t.stats[0]],
    [kg((recap?.volumeKg ?? 0) / 1000), t.stats[1]],
    [String(recap?.sets ?? 0), t.stats[2]],
    [String(recap?.exercises ?? 0), t.stats[3]],
    [String(recap?.records ?? 0), t.stats[4]],
  ];
  const current = data[step];
  const share = async () => {
    if (!slide.current || sharing || !recap?.workouts) return;
    setSharing(true);
    setError(false);
    let uri: string | undefined;
    try {
      if (Platform.OS !== "web" && !(await Sharing.isAvailableAsync()))
        throw new Error();
      uri = await captureRef(slide.current, {
        format: "png",
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
      });
      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = `rigor-retrospectiva-${mes}-${step + 1}.png`;
        link.click();
      } else
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: t.shareTitle,
        });
      track("share_created", { kind: "recap" });
    } catch {
      setError(true);
    } finally {
      if (uri && Platform.OS !== "web") releaseCapture(uri);
      setSharing(false);
    }
  };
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
            <IconButton label={t.close} icon={X} onPress={close} />
          </View>
        </View>
      }
      footer={
        recap?.workouts && !query.isError ? (
          <>
            {error && <Text tone="warning">{t.shareUnavailable}</Text>}
            <View
              style={{
                ...row,
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              {step > 0 && (
                <Button
                  label={t.previous}
                  variant="ghost"
                  onPress={() => set(step - 1)}
                />
              )}
              <Button
                label={t.share}
                variant="outline"
                disabled={sharing}
                onPress={() => void share()}
              />
              <Button
                label={step === 4 ? t.done : t.next}
                onPress={() => (step === 4 ? close() : set(step + 1))}
              />
            </View>
          </>
        ) : undefined
      }
    >
      {!valid ? (
        <Text>{t.invalid}</Text>
      ) : loading ? (
        <Loading label={t.loading} block />
      ) : query.isError ? (
        <>
          <Text tone="warning">{t.failed}</Text>
          <Button label={t.retry} onPress={() => void query.refetch()} />
        </>
      ) : premium ? (
        <>
          <Display size={44}>{t.yours}</Display>
          <Text>{t.premiumHint}</Text>
          <Button label={t.premium} onPress={() => router.push("/paywall")} />
          <Button
            variant="ghost"
            label={t.refresh}
            onPress={() => void query.refetch()}
          />
        </>
      ) : recap?.workouts && current ? (
        <View
          ref={slide}
          collapsable={false}
          style={{
            backgroundColor: colors.background,
            gap: 8,
            paddingVertical: 20,
          }}
        >
          <Label tone="accent">
            {format(t.slide, { month: title, index: step + 1 })}
          </Label>
          <Display size={Math.min(150, width * 0.35)}>{current[0]}</Display>
          <Display size={48}>{current[1]}</Display>
          {step === 1 && recap.volumeChange !== null && (
            <Text>
              {recap.volumeChange === 0
                ? t.sameVolume
                : format(recap.volumeChange > 0 ? t.more : t.less, {
                    percent: Math.abs(recap.volumeChange),
                  })}
            </Text>
          )}
        </View>
      ) : (
        <Text tone="muted">{t.empty}</Text>
      )}
    </Screen>
  );
}
