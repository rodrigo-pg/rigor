import { exercises, sessionVolume } from "@rigor/domain";
import { weeklyActivity } from "@rigor/domain/hybrid";
import { progressStory, sessionRecords } from "@rigor/domain/records";
import { contentText, exerciseName, format } from "@rigor/i18n";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { ImagePlus, X } from "lucide-react-native";
import { type ComponentRef, useRef, useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { track } from "../../../lib/analytics";
import { features } from "../../../lib/features";
import { copy, locale } from "../../../lib/i18n";
import {
  Bars,
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  IconButton,
  Label,
  row,
  Screen,
  Symbol,
  Text,
  useColors,
} from "../../../ui";
import { cardioTotals, workouts } from "../../workout";

const t = copy.story;
const nameOf = (id: string) => {
  const exercise = exercises.find((item) => item.id === id);
  return exercise ? exerciseName(locale, exercise) : id;
};
const templates = ["story", "progression", "feed"] as const;
const kg = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format;
const metaAppId = process.env.EXPO_PUBLIC_META_APP_ID;
/** Same color with ~85% opacity, for text panels over a photo. */
const translucent = (hex: string) =>
  /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}D9` : hex;
export function Story() {
  const { sessionId, exerciseId } = useLocalSearchParams<{
    sessionId?: string;
    exerciseId?: string;
  }>();
  const history = workouts((s) => s.history);
  const session =
    history.find((item) => item.id === sessionId) ??
    (!sessionId ? history[0] : undefined);
  const records = session ? sessionRecords(session, history) : [];
  const record = exerciseId
    ? records.find((item) => item.exercise.id === exerciseId)
    : records[0];
  const [template, setTemplate] = useState<(typeof templates)[number]>("story");
  const [sticker, setSticker] = useState<keyof typeof t.sticker>("brand");
  const stickerOptions = [
    "brand",
    record ? "record" : "completed",
    "custom",
  ] as const;
  const [photo, setPhoto] = useState<string>();
  const hasPhoto = Boolean(photo);
  const isSquare = template === "feed";
  const isProgression = template === "progression";
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const view = useRef<ComponentRef<typeof View>>(null);
  const c = useColors();
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/hoje");
  const pick = async () => {
    try {
      setMessage("");
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setImageReady(false);
        setPhoto(result.assets[0].uri);
      }
    } catch {
      setMessage(t.pickFailed);
    }
  };
  const render = async (target: "share" | "instagram" = "share") => {
    if (!session || !view.current || busy) return;
    setBusy(true);
    setMessage("");
    let uri: string | undefined;
    try {
      if (Platform.OS !== "web" && !(await Sharing.isAvailableAsync()))
        throw new Error();
      uri = await captureRef(view.current, {
        format: "png",
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
        width: 1080,
        height: isSquare ? 1080 : 1920,
      });
      if (target === "instagram") {
        const { default: NativeShare, Social } = await import(
          "react-native-share"
        );
        await NativeShare.shareSingle({
          social: Social.InstagramStories,
          appId: metaAppId ?? "",
          backgroundImage: uri,
          attributionURL: "https://rigor.app",
        });
      } else if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = "rigor-treino.png";
        link.click();
      } else
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: t.shareWorkout,
          UTI: "public.png",
        });
      track("share_created", { kind: "story" });
    } catch {
      setMessage(t.shareFailed);
    } finally {
      if (uri && Platform.OS !== "web") releaseCapture(uri);
      setBusy(false);
    }
  };
  const progress = session
    ? progressStory(session, history, record?.exercise.id)
    : undefined;
  const weekCardio = weeklyActivity(history, 6);
  const count = session?.entries.length ?? 0;
  const sets = format(count === 1 ? t.set : t.sets, { count });
  const cardio = session ? cardioTotals(session) : { minutes: 0, km: 0 };
  // Cardio days (no sets) show time and distance instead of volume.
  const cardioOnly = Boolean(session && !count && cardio.minutes);
  const number = session
    ? cardioOnly
      ? cardio.km
        ? `${kg(cardio.km)} km`
        : `${cardio.minutes} min`
      : isSquare
        ? sets
        : record
          ? `${kg(record.entry.loadKg)} kg × ${record.entry.reps}`
          : `${kg(sessionVolume(session))} kg`
    : "";
  return (
    <Screen
      header={
        <View style={{ ...row, paddingHorizontal: 12 }}>
          <Display size={34} style={fill}>
            {t.title}
          </Display>
          <IconButton label={copy.social.close} icon={X} onPress={close} />
        </View>
      }
      footer={
        session ? (
          <>
            {message && (
              <Text accessibilityRole="alert" tone="warning">
                {message}
              </Text>
            )}
            <Button
              label={
                busy
                  ? t.preparing
                  : Platform.OS === "web"
                    ? t.download
                    : t.share
              }
              disabled={busy || (hasPhoto && !imageReady)}
              onPress={() => void render()}
            />
            {metaAppId && Platform.OS !== "web" && !isSquare && (
              <Button
                label={t.instagram}
                variant="outline"
                disabled={busy || (hasPhoto && !imageReady)}
                onPress={() => void render("instagram")}
              />
            )}
          </>
        ) : undefined
      }
    >
      {session ? (
        <>
          <Label>{t.templates}</Label>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {templates.map((name) => (
              <Chip
                key={name}
                label={t.layouts[name]}
                selected={template === name}
                onPress={() => setTemplate(name)}
              />
            ))}
          </View>
          <Card style={{ alignItems: "center", padding: 16 }}>
            <View
              ref={view}
              collapsable={false}
              style={{
                width: "100%",
                maxWidth: 240,
                aspectRatio: isSquare ? 1 : 9 / 16,
                backgroundColor: c.background,
                overflow: "hidden",
                justifyContent: "space-between",
                padding: 16,
              }}
            >
              {photo && (
                <Image
                  accessible={false}
                  source={{ uri: photo }}
                  onLoad={() => setImageReady(true)}
                  onError={() => {
                    setImageReady(false);
                    setMessage(t.loadFailed);
                  }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              )}
              <View
                style={{
                  alignSelf: hasPhoto ? "flex-end" : "flex-start",
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  backgroundColor: hasPhoto ? c.primary : c.background,
                }}
              >
                <Text
                  weight="semibold"
                  size={11}
                  tone={hasPhoto ? "onPrimary" : "accent"}
                >
                  {sticker === "custom" ? custom : t.sticker[sticker]}
                </Text>
              </View>
              <View
                style={{
                  gap: 6,
                  backgroundColor: hasPhoto
                    ? translucent(c.background)
                    : "transparent",
                  borderRadius: 12,
                  padding: hasPhoto ? 12 : 0,
                }}
              >
                {isProgression && cardioOnly ? (
                  <>
                    <Label>{copy.hybrid.cardioStat}</Label>
                    <Display size={46}>
                      {`${weekCardio.at(-1)?.cardioMinutes ?? cardio.minutes} min`}
                    </Display>
                    <Text tone="muted" size={12}>
                      {t.cardioWeek}
                    </Text>
                    <Bars
                      height={72}
                      values={weekCardio.map((week) => week.cardioMinutes)}
                    />
                  </>
                ) : isProgression && progress?.values ? (
                  <>
                    <Label>
                      {format(t.oneRm, {
                        exercise: nameOf(progress.exerciseId),
                      })}
                    </Label>
                    <Display size={46}>
                      {progress.delta > 0
                        ? `+${kg(progress.delta)} kg`
                        : `${kg(progress.current)} kg`}
                    </Display>
                    <Text tone="muted" size={12}>
                      {progress.delta > 0
                        ? format(t.since, { count: progress.sessions })
                        : t.firstOneRm}
                    </Text>
                    <Bars relative height={72} values={progress.values} />
                    {progress.volumePct !== undefined && (
                      <Text size={12} weight="semibold">
                        {format(t.volumeVs, {
                          pct: `${progress.volumePct >= 0 ? "+" : "−"}${Math.abs(progress.volumePct)}%`,
                          day: session.day.label,
                        })}
                      </Text>
                    )}
                  </>
                ) : (
                  <>
                    <Label>
                      {(record
                        ? exerciseName(locale, record.exercise)
                        : null) ?? contentText(locale, session.day.focus)}
                    </Label>
                    <Display size={isSquare ? 40 : 46}>{number}</Display>
                    <Text tone="muted" size={12}>
                      {cardioOnly
                        ? `${contentText(locale, session.day.focus)} · ${cardio.minutes} min`
                        : format(t.caption, { day: session.day.label, sets })}
                    </Text>
                  </>
                )}
                <View style={row}>
                  <Symbol width={25} />
                  <Display size={20}>Rigor</Display>
                </View>
              </View>
            </View>
          </Card>
          <View style={row}>
            <Button
              label={photo ? t.changePhoto : t.choosePhoto}
              icon={ImagePlus}
              variant="outline"
              style={{ flex: 1 }}
              onPress={() => void pick()}
            />
            {photo && (
              <Button
                label={copy.feed.removePhoto}
                variant="ghost"
                onPress={() => {
                  setPhoto(undefined);
                  setImageReady(false);
                }}
              />
            )}
          </View>
          <Label>{t.stickers}</Label>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {stickerOptions.map((item) => (
              <Chip
                key={item}
                label={t.sticker[item]}
                selected={sticker === item}
                onPress={() => setSticker(item)}
              />
            ))}
          </View>
          {sticker === "custom" && (
            <Field
              label={t.stickerText}
              value={custom}
              maxLength={32}
              onChangeText={setCustom}
            />
          )}
          {features.social && (
            <Button
              label={t.postGroup}
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: "/social",
                  params: { sessionId: session.id },
                })
              }
            />
          )}
        </>
      ) : (
        <Card>
          <Text tone="muted">{t.empty}</Text>
        </Card>
      )}
    </Screen>
  );
}
