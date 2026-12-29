import { sumMeals } from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetch as expoFetch } from "expo/fetch";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, useIsFocused } from "expo-router";
import {
  Camera as CameraIcon,
  Images,
  Minus,
  Pencil,
  Plus,
  ScanLine,
  ShieldCheck,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import { track } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  ActionTile,
  Button,
  Card,
  Display,
  Field,
  fill,
  Header,
  IconAction,
  IconButton,
  Label,
  Note,
  NumberWithUnit,
  PillButton,
  row,
  Screen,
  Text,
  useColors,
} from "../../../ui";
import { useNutrition } from "..";
import { mealSlotLabel, nutritionNumber } from "../presentation";
import { type Food, FoodPicker } from "./food-search";
import { FullCamera } from "./full-camera";
import { SlotPicker } from "./slot-picker";

const t = copy.foodCapture;
type Row = {
  key: string;
  foodId: string;
  name: string;
  grams: number;
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  /** null when the person chose the food. */
  confidence: number | null;
};

export function MealPhoto() {
  const [access, request] = useCameraPermissions();
  const focused = useIsFocused();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{
    uri: string;
    width: number;
    height: number;
  }>();
  const [slot, setSlot] = useState("Almoço");
  // Recognized foods, editable: grams, swap for another TACO food, remove, add.
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<string>();
  const [note, setNote] = useState("");
  // Hints for wrong items ("é batata-doce"), sent back with the same photo.
  const [fixes, setFixes] = useState<Record<string, string>>({});
  const [flagging, setFlagging] = useState<string>();
  const photoId = useRef<string>(null);
  const [cameraError, setCameraError] = useState("");
  const data = useNutrition();
  const cache = useQueryClient();
  const consents = useQuery({
    queryKey: ["consents"],
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.me.consents.get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  const allowed = Boolean(
    consents.data?.some(
      (item) => item.purpose === "ai_processing" && item.granted,
    ),
  );
  const colors = useColors();
  const pending = useRef<AbortController>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const poll = async (id: string, signal: AbortSignal) => {
    const photos = api.v1.nutrition["meal-photos"];
    for (let step = 0; step < 30 && !signal.aborted; step++) {
      const result = await photos({ id }).get({ fetch: { signal } });
      if (
        result.error ||
        !result.data ||
        !("status" in result.data) ||
        result.data.status === "failed"
      )
        throw new Error();
      if (result.data.status === "ready") {
        const items = result.data.result?.items ?? [];
        track("meal_photo_analyzed", { items: items.length });
        return items;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error();
  };
  const toRows = (items: Awaited<ReturnType<typeof poll>>): Row[] =>
    items
      .map((item) => ({
        key: item.foodId,
        foodId: item.foodId,
        name: item.name,
        grams: Math.round(item.grams),
        per100: item.macros,
        confidence: item.confidence,
      }))
      // Heaviest first: what weighs most on the plate leads the list.
      .sort((a, b) => b.per100.kcal * b.grams - a.per100.kcal * a.grams);
  /** Same photo again, with the hints for the items marked as wrong. */
  const retry = useMutation({
    mutationFn: async () => {
      const id = photoId.current;
      if (!id) throw new Error();
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const corrections = rows.flatMap((item) => {
        const hint = fixes[item.key]?.trim();
        return hint && item.confidence !== null
          ? [{ foodId: item.foodId, hint: hint.slice(0, 80) }]
          : [];
      });
      const description = note.trim();
      const queued = await api.v1.nutrition["meal-photos"]({ id }).retry.post(
        { corrections, ...(description ? { note: description } : {}) },
        { fetch: { signal: controller.signal } },
      );
      if (queued.error || queued.status !== 202) throw new Error();
      return poll(id, controller.signal);
    },
    onSuccess: (items) => {
      setRows(toRows(items));
      setFixes({});
      setFlagging(undefined);
      setEditing(undefined);
    },
  });
  const analyze = useMutation({
    mutationFn: async () => {
      if (!image) throw new Error();
      const context = ImageManipulator.manipulate(image.uri);
      if (Math.max(image.width, image.height) > 1024)
        context.resize(
          image.width >= image.height ? { width: 1024 } : { height: 1024 },
        );
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({
        compress: 0.65,
        format: SaveFormat.JPEG,
      });
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const signal = controller.signal;
      const photos = api.v1.nutrition["meal-photos"];
      const reservation = await photos["upload-url"].post(undefined, {
        fetch: { signal },
      });
      if (reservation.status === 402) {
        router.push("/paywall");
        return [];
      }
      if (reservation.error || !reservation.data || "error" in reservation.data)
        throw new Error();
      const { id, storagePath, uploadUrl } = reservation.data;
      const bytes =
        Platform.OS === "web"
          ? await (await fetch(saved.uri, { signal })).arrayBuffer()
          : await new File(saved.uri).arrayBuffer();
      if (bytes.byteLength > 712500) throw new Error();
      const upload = await expoFetch(uploadUrl, {
        method: "PUT",
        headers: { "content-type": "image/jpeg", "cache-control": "no-store" },
        body: bytes,
        signal,
      });
      if (!upload.ok) throw new Error();
      const description = note.trim();
      const queued = await photos.analyze.post(
        {
          storagePath,
          mealSlot: slot,
          ...(description ? { note: description } : {}),
          consent: "v1",
        },
        { fetch: { signal } },
      );
      if (queued.error || queued.status !== 202) throw new Error();
      photoId.current = id;
      // The API recorded the ai_processing consent with this request.
      if (!allowed) void cache.invalidateQueries({ queryKey: ["consents"] });
      return poll(id, signal);
    },
    onSuccess: (items) => setRows(toRows(items)),
  });
  const select = (item: { uri: string; width: number; height: number }) => {
    setImage(item);
    setOpen(false);
    setRows([]);
    setEditing(undefined);
    setFixes({});
    setFlagging(undefined);
    photoId.current = null;
    retry.reset();
    setCameraError("");
    analyze.reset();
  };
  const gallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        exif: false,
        quality: 0.85,
      });
      const first = result.assets?.[0];
      if (first) select(first);
    } catch {
      setCameraError(t.galleryFailed);
    }
  };
  const capture = async () => {
    try {
      const result = await camera.current?.takePictureAsync({
        quality: 0.75,
        exif: false,
      });
      if (result) select(result);
    } catch {
      setCameraError(t.captureFailed);
    }
  };
  const estimates = rows.map((item) => {
    const factor = item.grams / 100;
    return {
      ...item,
      kcal: item.per100.kcal * factor,
      protein: item.per100.protein * factor,
      carbs: item.per100.carbs * factor,
      fat: item.per100.fat * factor,
    };
  });
  const change = (key: string, next: Partial<Row> | null) =>
    setRows((current) =>
      next
        ? current.map((item) =>
            item.key === key ? { ...item, ...next } : item,
          )
        : current.filter((item) => item.key !== key),
    );
  const fromFood = (food: Food) => ({
    foodId: food.id,
    name: food.name,
    per100: {
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
    },
    // Chosen by the person: no "check this" hint.
    confidence: null,
  });
  const totals = sumMeals(estimates);
  const items = estimates.filter((item) => item.grams > 0);
  const hasFixes = rows.some(
    (item) => item.confidence !== null && Boolean(fixes[item.key]?.trim()),
  );
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/alimentacao");
  const openCamera = async () => {
    try {
      const status = access?.granted ? access : await request();
      if (status.granted) {
        setReady(false);
        setCameraError("");
        setOpen(true);
      } else setCameraError(t.permission);
    } catch {
      setCameraError(t.galleryOnly);
    }
  };
  // Full-screen camera: preview fills the screen, controls float on top.
  if (open && focused && access?.granted && !image)
    return (
      <FullCamera
        title={mealSlotLabel(slot)}
        closeLabel={t.closeCamera}
        onClose={() => setOpen(false)}
        frame="square"
        camera={
          <CameraView
            ref={camera}
            style={fill}
            onCameraReady={() => setReady(true)}
            onMountError={() => {
              setCameraError(t.cameraFailed);
              setOpen(false);
            }}
          />
        }
        footer={
          <View style={{ ...row, justifyContent: "space-between" }}>
            <IconButton
              label={t.gallery}
              icon={Images}
              onPress={() => void gallery()}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.shutter}
              accessibilityState={{ disabled: !ready }}
              disabled={!ready}
              onPress={() => void capture()}
              style={({ pressed }) => ({
                width: 80,
                height: 80,
                borderRadius: 40,
                borderWidth: 4,
                borderColor: "#fff",
                alignItems: "center",
                justifyContent: "center",
                opacity: !ready ? 0.5 : pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 31,
                  backgroundColor: colors.primary,
                }}
              />
            </Pressable>
            <View style={{ width: 48 }} />
          </View>
        }
      />
    );
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {estimates.length ? t.recognized : t.photo}
        </Header>
      }
      footer={
        image && !analyze.isSuccess && !items.length ? (
          <Button
            label={
              analyze.isPending ? t.analyzing : allowed ? t.recognize : t.allow
            }
            disabled={analyze.isPending}
            onPress={() => analyze.mutate()}
          />
        ) : items.length ? (
          // With correction hints, re-analyzing is the main action, next to Save.
          <View style={{ ...row, gap: 10 }}>
            {hasFixes && (
              <View style={fill}>
                <Button
                  label={retry.isPending ? t.reanalyzing : t.reanalyzeShort}
                  icon={WandSparkles}
                  style={{ minHeight: 56 }}
                  disabled={retry.isPending}
                  onPress={() => retry.mutate()}
                />
              </View>
            )}
            <View style={fill}>
              <Button
                label={hasFixes ? t.saveShort : copy.foodDiary.save}
                variant={hasFixes ? "outline" : "primary"}
                style={{ minHeight: 56 }}
                disabled={
                  data.add.isPending || retry.isPending || totals.kcal > 5000
                }
                onPress={() =>
                  data.add.mutate(
                    {
                      ...totals,
                      slot,
                      title: items
                        .map((item) => item.name)
                        .join(", ")
                        .slice(0, 100),
                    },
                    { onSuccess: () => router.replace("/alimentacao") },
                  )
                }
              />
            </View>
          </View>
        ) : undefined
      }
    >
      <Display>{image ? t.review : t.photograph}</Display>
      {!backendEnabled ? (
        <Card>
          <Text tone="muted">{t.connect}</Text>
        </Card>
      ) : (
        <>
          <SlotPicker value={slot} onChange={setSlot} />
          {image ? (
            <Image
              accessibilityLabel={t.preview}
              source={{ uri: image.uri }}
              style={{ height: 220, borderRadius: 14 }}
              resizeMode="cover"
            />
          ) : (
            <Note icon={ScanLine}>{t.framing}</Note>
          )}
          {cameraError && (
            <Text accessibilityRole="alert" tone="warning">
              {cameraError}
            </Text>
          )}
          {!analyze.isPending && (
            <View style={{ ...row, gap: 10 }}>
              <ActionTile
                label={image ? t.retake : t.camera}
                glyph={CameraIcon}
                height={110}
                onPress={() => {
                  setImage(undefined);
                  void openCamera();
                }}
              />
              <ActionTile
                label={t.gallery}
                glyph={Images}
                height={110}
                onPress={() => void gallery()}
              />
            </View>
          )}
          {/* AI disclosure next to the action (App Review 5.1.2 and LGPD);
              after the first analysis the ai_processing consent is on file. */}
          {image && !analyze.isSuccess && (
            <>
              <Field
                label={t.noteLabel}
                placeholder={t.notePlaceholder}
                value={note}
                onChangeText={setNote}
                maxLength={200}
                multiline
                editable={!analyze.isPending}
              />
              <Note icon={ShieldCheck}>{allowed ? t.privacy : t.consent}</Note>
            </>
          )}
          {analyze.isError && (
            <Text accessibilityRole="alert" tone="warning">
              {t.analysisFailed}
            </Text>
          )}
          {analyze.isSuccess && !estimates.length && editing !== "add" && (
            <Text tone="muted">{t.empty}</Text>
          )}
          {analyze.isSuccess && (
            <>
              {estimates.length > 0 && (
                <>
                  <NumberWithUnit
                    value={nutritionNumber(Math.round(totals.kcal))}
                    unit={t.estimated}
                  />
                  <Text tone="muted">
                    {format(t.macros, {
                      protein: nutritionNumber(Math.round(totals.protein)),
                      carbs: nutritionNumber(Math.round(totals.carbs)),
                      fat: nutritionNumber(Math.round(totals.fat)),
                    })}
                  </Text>
                </>
              )}
              {estimates.map((item) => (
                <Card key={item.key}>
                  <View style={row}>
                    <View style={fill}>
                      <Text weight="semibold">{item.name}</Text>
                      <Text size={12} tone="muted">
                        {format(t.itemEnergy, {
                          kcal: nutritionNumber(Math.round(item.kcal)),
                          share: totals.kcal
                            ? Math.round((item.kcal / totals.kcal) * 100)
                            : 0,
                        })}
                      </Text>
                    </View>
                    <IconAction
                      label={format(t.removeFood, { food: item.name })}
                      icon={Trash2}
                      onPress={() => change(item.key, null)}
                    />
                  </View>
                  <View style={row}>
                    <View style={fill}>
                      {item.confidence !== null && (
                        <Text
                          size={12}
                          tone={item.confidence < 0.65 ? "warning" : "muted"}
                        >
                          {item.confidence < 0.65
                            ? t.confirmFood
                            : t.confirmPortion}
                        </Text>
                      )}
                    </View>
                    <IconButton
                      label={format(t.decrease, { food: item.name })}
                      icon={Minus}
                      onPress={() =>
                        change(item.key, {
                          grams: Math.max(10, item.grams - 10),
                        })
                      }
                    />
                    <Text style={{ minWidth: 56, textAlign: "center" }}>
                      {nutritionNumber(item.grams)} g
                    </Text>
                    <IconButton
                      label={format(t.increase, { food: item.name })}
                      icon={Plus}
                      onPress={() =>
                        change(item.key, {
                          grams: Math.min(1200, item.grams + 10),
                        })
                      }
                    />
                  </View>
                  {/* Labeled actions: fix it yourself, or tell the Rigor and
                      analyze again. */}
                  <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                    <PillButton
                      label={t.edit}
                      icon={Pencil}
                      accessibilityLabel={format(t.swap, { food: item.name })}
                      tone={editing === item.key ? "accent" : "text"}
                      onPress={() => {
                        setFlagging(undefined);
                        setEditing(editing === item.key ? undefined : item.key);
                      }}
                    />
                    {item.confidence !== null && (
                      <PillButton
                        label={t.askFix}
                        icon={WandSparkles}
                        accessibilityLabel={format(t.flag, { food: item.name })}
                        tone={
                          flagging === item.key || fixes[item.key]?.trim()
                            ? "accent"
                            : "text"
                        }
                        onPress={() => {
                          setEditing(undefined);
                          setFlagging(
                            flagging === item.key ? undefined : item.key,
                          );
                        }}
                      />
                    )}
                  </View>
                  {flagging === item.key && (
                    <Field
                      label={t.fixLabel}
                      placeholder={t.fixPlaceholder}
                      value={fixes[item.key] ?? ""}
                      onChangeText={(hint) =>
                        setFixes({ ...fixes, [item.key]: hint })
                      }
                      maxLength={80}
                      autoFocus
                    />
                  )}
                  {editing === item.key && (
                    <FoodPicker
                      onPick={(food) => {
                        change(item.key, fromFood(food));
                        setEditing(undefined);
                      }}
                    />
                  )}
                </Card>
              ))}
              {retry.isError && (
                <Text accessibilityRole="alert" tone="warning">
                  {t.analysisFailed}
                </Text>
              )}
              {editing === "add" ? (
                <Card>
                  <View style={row}>
                    <View style={fill}>
                      <Label>{t.addFood}</Label>
                    </View>
                    <IconAction
                      label={copy.foodDiary.cancel}
                      icon={X}
                      onPress={() => setEditing(undefined)}
                    />
                  </View>
                  <FoodPicker
                    onPick={(food) => {
                      setRows((current) => [
                        ...current,
                        {
                          key: `${food.id}-${Date.now()}`,
                          grams: 100,
                          ...fromFood(food),
                        },
                      ]);
                      setEditing(undefined);
                    }}
                  />
                </Card>
              ) : (
                <Button
                  label={t.addFood}
                  icon={Plus}
                  variant="outline"
                  onPress={() => setEditing("add")}
                />
              )}
            </>
          )}
          {data.add.isError && (
            <Text tone="warning" accessibilityRole="alert">
              {copy.foodDiary.saveFailed}
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}
