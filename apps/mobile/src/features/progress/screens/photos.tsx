import { localDate } from "@rigor/domain/nutrition-review";
import { format } from "@rigor/i18n";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { Camera, Lock, Plus } from "lucide-react-native";
import { type ComponentRef, useRef, useState } from "react";
import { Image, Platform, View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Chip,
  ErrorState,
  fill,
  Header,
  Icon,
  IconButton,
  Label,
  row,
  Screen,
  Text,
  useColors,
} from "../../../ui";
import { type Photo, type Pose, useProgressPhotos } from "../photos";
import { deviceZone } from "../weights";

const t = copy.photos;
const poses = (["front", "side", "back"] as const).map(
  (id, i) => [id, t.poses[i] ?? id] as const,
);
const dateLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const wrap = { ...row, flexWrap: "wrap" } as const;
function PhotoCell({
  photo,
  onReady,
}: {
  photo?: Photo;
  onReady: (ready: boolean) => void;
}) {
  const c = useColors();
  return (
    <View style={{ ...fill, gap: 6 }}>
      <View
        style={{
          aspectRatio: 0.57,
          borderRadius: 12,
          overflow: "hidden",
          backgroundColor: c.surface,
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {photo ? (
          <Image
            source={{ uri: photo.url, cache: "reload" }}
            onLoad={() => onReady(true)}
            onError={() => onReady(false)}
            resizeMode="cover"
            accessibilityLabel={format(t.photoOf, {
              date: dateLabel(photo.takenOn),
            })}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <>
            <Icon glyph={Camera} tone="muted" />
            <Text size={12} tone="muted">
              {t.noPhoto}
            </Text>
          </>
        )}
      </View>
      {photo && (
        <Text size={13} tone="muted">
          {dateLabel(photo.takenOn)}
        </Text>
      )}
    </View>
  );
}
export function Photos() {
  const c = useColors();
  const { items, query, save, remove } = useProgressPhotos();
  const [pose, setPose] = useState<Pose>("front");
  const [period, setPeriod] = useState<12 | 4 | "choose">(12);
  const [selected, setSelected] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string>();
  const [sharing, setSharing] = useState(false);
  const [loaded, setLoaded] = useState<Record<number, string>>({});
  const view = useRef<ComponentRef<typeof View>>(null);
  const photos = items
    .filter((item) => item.pose === pose)
    .sort((a, b) => b.takenOn.localeCompare(a.takenOn));
  const [latest, ...older] = photos;
  const target =
    Date.parse(latest?.takenOn ?? "") -
    (period === "choose" ? 0 : period) * 7 * 86_400_000;
  const before =
    period === "choose"
      ? (older.find((item) => item.id === selected) ?? older[0])
      : older.reduce<Photo | undefined>(
          (best, item) =>
            !best ||
            Math.abs(Date.parse(item.takenOn) - target) <
              Math.abs(Date.parse(best.takenOn) - target)
              ? item
              : best,
          undefined,
        );
  const busy = picking || save.isPending || remove.isPending || sharing;
  const open = async (camera: boolean) => {
    setPicking(true);
    setError("");
    let temporary: string | undefined;
    try {
      if (
        camera &&
        Platform.OS !== "web" &&
        !(await ImagePicker.requestCameraPermissionsAsync()).granted
      )
        throw new Error(t.cameraDenied);
      const result = camera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            exif: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            exif: false,
          });
      const asset = result.assets?.[0];
      if (!asset) return;
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1440)
        context.resize(
          asset.width >= asset.height ? { width: 1440 } : { height: 1440 },
        );
      const image = await context.renderAsync();
      const converted = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.75,
        base64: true,
      });
      temporary = converted.uri;
      if (!converted.base64) throw new Error(t.prepareFailed);
      if (converted.base64.length > 980000) throw new Error(t.tooLarge);
      await save.mutateAsync({
        pose,
        takenOn: localDate(new Date(), deviceZone()),
        jpeg: converted.base64,
      });
      setAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      if (temporary && Platform.OS !== "web") {
        try {
          new File(temporary).delete();
        } catch {
          /* Temporary cache file; it can already have been removed. */
        }
      }
      setPicking(false);
    }
  };
  const share = async () => {
    if (!view.current || !before || !latest) return;
    setSharing(true);
    setError("");
    let uri: string | undefined;
    try {
      if (Platform.OS !== "web" && !(await Sharing.isAvailableAsync()))
        throw new Error();
      uri = await captureRef(view.current, {
        format: "png",
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
      });
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = uri;
        a.download = "rigor-antes-e-depois.png";
        a.click();
      } else
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: t.shareTitle,
        });
    } catch {
      setError(t.exportFailed);
    } finally {
      if (uri && Platform.OS !== "web") releaseCapture(uri);
      setSharing(false);
    }
  };
  const comparison = [before, latest];
  return (
    <Screen
      header={
        <Header
          back={() =>
            router.canGoBack() ? router.back() : router.replace("/progresso")
          }
          right={
            <IconButton
              icon={Plus}
              label={t.add}
              onPress={() => {
                if (busy) return;
                setError("");
                setAdding((value) => !value);
              }}
            />
          }
        >
          {t.title}
        </Header>
      }
      footer={
        <Button
          label={t.shareTitle}
          variant="outline"
          disabled={
            busy ||
            !before ||
            !latest ||
            loaded[0] !== before.url ||
            loaded[1] !== latest.url
          }
          onPress={() => void share()}
        />
      }
    >
      <View style={wrap}>
        {poses.map(([id, name]) => (
          <Chip
            key={id}
            label={name}
            selected={id === pose}
            onPress={() => {
              if (!busy) {
                setPose(id);
                setSelected(undefined);
                setDeleting(undefined);
              }
            }}
          />
        ))}
      </View>
      {adding && (
        <Card>
          <Label>
            {format(t.addPose, {
              pose: poses.find(([id]) => id === pose)?.[1] ?? pose,
            })}
          </Label>
          <Text tone="muted">
            {backendEnabled ? t.consentAccount : t.consentDevice}
          </Text>
          <Button
            label={t.gallery}
            disabled={busy}
            onPress={() => void open(false)}
          />
          {Platform.OS !== "web" && (
            <Button
              label={t.camera}
              variant="outline"
              disabled={busy}
              onPress={() => void open(true)}
            />
          )}
        </Card>
      )}
      {query.isError && (
        <ErrorState
          message={copy.loadError}
          retry={copy.retry}
          onRetry={() => void query.refetch()}
        />
      )}
      {error && (
        <Text accessibilityRole="alert" tone="warning">
          {error}
        </Text>
      )}
      <View
        collapsable={false}
        ref={view}
        style={{
          ...row,
          alignItems: "flex-start",
          gap: 8,
          backgroundColor: c.background,
        }}
      >
        {comparison.map((photo, i) => (
          <PhotoCell
            key={
              photo
                ? `${i}:${photo.id}:${photo.url.startsWith("data:") ? "local" : photo.url}`
                : `empty:${i}`
            }
            photo={photo}
            onReady={(ready) => {
              if (photo)
                setLoaded((state) => ({
                  ...state,
                  [i]: ready ? photo.url : "",
                }));
            }}
          />
        ))}
      </View>
      <Label>{t.compare}</Label>
      <View style={wrap}>
        {([12, 4, "choose"] as const).map((option) => (
          <Chip
            key={option}
            label={
              option === "choose"
                ? t.choose
                : format(t.weeks, { count: option })
            }
            selected={option === period}
            onPress={() => {
              if (!busy) setPeriod(option);
            }}
          />
        ))}
      </View>
      {period === "choose" && (
        <Card>
          {older.length ? (
            older.map((photo) => (
              <Chip
                key={photo.id}
                label={dateLabel(photo.takenOn)}
                selected={photo.id === before?.id}
                onPress={() => setSelected(photo.id)}
              />
            ))
          ) : (
            <Text tone="muted">{t.addMore}</Text>
          )}
        </Card>
      )}
      <Card style={row}>
        <Icon glyph={Lock} tone="muted" size={18} />
        <Text style={fill}>{t.private}</Text>
      </Card>
      {comparison.map(
        (photo, index) =>
          photo && (
            <Button
              key={photo.id}
              variant="ghost"
              label={
                deleting === photo.id
                  ? t.confirmDelete
                  : index === 0
                    ? t.deleteBefore
                    : t.deleteLatest
              }
              disabled={busy}
              onPress={() => {
                if (deleting !== photo.id) {
                  setDeleting(photo.id);
                  return;
                }
                setError("");
                remove.mutate(photo.id, {
                  onSuccess: () => setDeleting(undefined),
                  onError: () => setError(t.deleteFailed),
                });
              }}
            />
          ),
      )}
    </Screen>
  );
}
