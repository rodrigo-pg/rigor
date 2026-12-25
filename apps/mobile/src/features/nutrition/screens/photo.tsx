import { slots, sumMeals } from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import { useMutation } from "@tanstack/react-query";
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
  Plus,
  X,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { track } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  ActionTile,
  Button,
  Card,
  Chip,
  Display,
  fill,
  Header,
  IconButton,
  Label,
  NumberWithUnit,
  row,
  Screen,
  Text,
  Toggle,
  useColors,
} from "../../../ui";
import { useNutrition } from "..";
import { mealSlotLabel, nutritionNumber } from "../presentation";

const t = copy.foodCapture;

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
  const [consent, setConsent] = useState(false);
  const [adjust, setAdjust] = useState<Record<string, number>>({});
  const [cameraError, setCameraError] = useState("");
  const data = useNutrition();
  const colors = useColors();
  const pending = useRef<AbortController>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const analyze = useMutation({
    mutationFn: async () => {
      if (!image || !consent) throw new Error();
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
      const queued = await photos.analyze.post(
        { storagePath, mealSlot: slot, consent: "v1" },
        { fetch: { signal } },
      );
      if (queued.error || queued.status !== 202) throw new Error();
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
    },
  });
  const select = (item: { uri: string; width: number; height: number }) => {
    setImage(item);
    setOpen(false);
    setConsent(false);
    setAdjust({});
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
  const estimates = (analyze.data ?? []).map((item) => {
    const grams = adjust[item.foodId] ?? Math.round(item.grams);
    const factor = grams / 100;
    return {
      ...item,
      grams,
      kcal: item.macros.kcal * factor,
      protein: item.macros.protein * factor,
      carbs: item.macros.carbs * factor,
      fat: item.macros.fat * factor,
    };
  });
  const totals = sumMeals(estimates);
  const items = estimates.filter((item) => item.grams > 0);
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
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          onCameraReady={() => setReady(true)}
          onMountError={() => {
            setCameraError(t.cameraFailed);
            setOpen(false);
          }}
        />
        <SafeAreaView style={{ flex: 1, justifyContent: "space-between" }}>
          <View style={{ ...row, paddingHorizontal: 8 }}>
            <IconButton
              label={t.closeCamera}
              icon={X}
              onPress={() => setOpen(false)}
            />
            <View style={fill}>
              <Text weight="semibold" style={{ textAlign: "center" }}>
                {mealSlotLabel(slot)}
              </Text>
            </View>
            <View style={{ width: 48 }} />
          </View>
          <View style={{ paddingHorizontal: 20 }}>
            <Card tone="raised" style={{ opacity: 0.92 }}>
              <Label>{t.guide}</Label>
              <Text size={13}>{t.framing}</Text>
            </Card>
          </View>
          <View
            style={{
              ...row,
              justifyContent: "space-between",
              paddingHorizontal: 28,
              paddingBottom: 24,
            }}
          >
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
        </SafeAreaView>
      </View>
    );
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {estimates.length ? t.recognized : t.photo}
        </Header>
      }
      footer={
        items.length ? (
          <Button
            label={copy.foodDiary.save}
            disabled={data.add.isPending || totals.kcal > 5000}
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
          <View style={{ ...row, flexWrap: "wrap" }}>
            {slots.map((name) => (
              <Chip
                key={name}
                label={mealSlotLabel(name)}
                selected={slot === name}
                onPress={() => setSlot(name)}
              />
            ))}
          </View>
          {image ? (
            <Image
              accessibilityLabel={t.preview}
              source={{ uri: image.uri }}
              style={{ height: 220, borderRadius: 14 }}
              resizeMode="cover"
            />
          ) : (
            <Card>
              <Label>{t.guide}</Label>
              <Text>{t.framing}</Text>
            </Card>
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
          {image && !analyze.isSuccess && (
            <Card>
              <Toggle label={t.consent} value={consent} onChange={setConsent} />
              <Text size={12} tone="muted">
                {t.privacy}
              </Text>
              <Button
                label={analyze.isPending ? t.analyzing : t.recognize}
                disabled={!consent || analyze.isPending}
                onPress={() => analyze.mutate()}
              />
            </Card>
          )}
          {analyze.isError && (
            <Text accessibilityRole="alert" tone="warning">
              {t.analysisFailed}
            </Text>
          )}
          {analyze.isSuccess && !estimates.length && (
            <Text tone="muted">{t.empty}</Text>
          )}
          {estimates.length > 0 && (
            <>
              <NumberWithUnit
                value={nutritionNumber(totals.kcal)}
                unit={t.estimated}
              />
              <Text tone="muted">
                {format(t.macros, {
                  protein: nutritionNumber(totals.protein),
                  carbs: nutritionNumber(totals.carbs),
                  fat: nutritionNumber(totals.fat),
                })}
              </Text>
              {estimates.map((item) => (
                <Card style={row} key={item.foodId}>
                  <View style={fill}>
                    <Text>{item.name}</Text>
                    <Text
                      tone={item.confidence < 0.65 ? "warning" : "muted"}
                      size={12}
                    >
                      {item.confidence < 0.65
                        ? t.confirmFood
                        : t.confirmPortion}
                    </Text>
                  </View>
                  <IconButton
                    label={format(t.decrease, { food: item.name })}
                    icon={Minus}
                    onPress={() =>
                      setAdjust({
                        ...adjust,
                        [item.foodId]: Math.max(0, item.grams - 10),
                      })
                    }
                  />
                  <Text>{nutritionNumber(item.grams)} g</Text>
                  <IconButton
                    label={format(t.increase, { food: item.name })}
                    icon={Plus}
                    onPress={() =>
                      setAdjust({
                        ...adjust,
                        [item.foodId]: Math.min(1200, item.grams + 10),
                      })
                    }
                  />
                </Card>
              ))}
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
