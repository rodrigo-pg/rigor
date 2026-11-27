import { kg } from "@rigor/domain";
import { slots, sumMeals } from "@rigor/domain/nutrition";
import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, useIsFocused } from "expo-router";
import { Minus, Plus } from "lucide-react-native";
import { useRef, useState } from "react";
import { Image, View } from "react-native";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import {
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
} from "../../../ui";
import { useNutrition } from "..";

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
        base64: true,
        compress: 0.65,
        format: SaveFormat.JPEG,
      });
      if (!saved.base64 || saved.base64.length > 950000) throw new Error();
      const result = await api.v1.nutrition["meal-photos"].analyze.post({
        jpeg: saved.base64,
        consent: "v1",
      });
      if (result.status === 402) {
        router.push("/paywall");
        return [];
      }
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      return result.data.items;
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
      setCameraError("Não deu para abrir a galeria.");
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
      setCameraError("Não deu para tirar a foto.");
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
    router.canGoBack() ? router.back() : router.replace("/hoje/alimentacao");
  return (
    <Screen
      header={
        <Header back={back}>
          {image ? "Refeição reconhecida" : "Foto da refeição"}
        </Header>
      }
      footer={
        items.length ? (
          <Button
            label="Salvar refeição"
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
                { onSuccess: () => router.replace("/hoje/alimentacao") },
              )
            }
          />
        ) : undefined
      }
    >
      <Display>
        {image ? "Confira a refeição" : "Fotografe sua refeição"}
      </Display>
      {!backendEnabled ? (
        <Card>
          <Text tone="muted">Conecte a API para usar o reconhecimento.</Text>
        </Card>
      ) : (
        <>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {slots.map((name) => (
              <Chip
                key={name}
                label={name}
                selected={slot === name}
                onPress={() => setSlot(name)}
              />
            ))}
          </View>
          {image ? (
            <Image
              accessibilityLabel="Foto da refeição escolhida"
              source={{ uri: image.uri }}
              style={{ height: 170, borderRadius: 14 }}
              resizeMode="cover"
            />
          ) : open && focused && access?.granted ? (
            <View
              style={{ aspectRatio: 1, overflow: "hidden", borderRadius: 14 }}
            >
              <CameraView
                ref={camera}
                style={fill}
                onCameraReady={() => setReady(true)}
                onMountError={() => setCameraError("A câmera não abriu.")}
              />
            </View>
          ) : (
            <Card>
              <Label>Como fotografar</Label>
              <Text>
                Coloque todo o prato no quadro. Não inclua pessoas, documentos
                ou informações pessoais na imagem.
              </Text>
            </Card>
          )}
          {cameraError && (
            <Text accessibilityRole="alert" tone="warning">
              {cameraError}
            </Text>
          )}
          {!image || !analyze.isPending ? (
            <View style={{ ...row, flexWrap: "wrap" }}>
              {!image &&
                (open ? (
                  <Button
                    label="Tirar foto"
                    disabled={!ready}
                    onPress={() => void capture()}
                  />
                ) : (
                  <Button
                    label="Abrir câmera"
                    variant="outline"
                    onPress={() =>
                      void (async () => {
                        try {
                          const status = access?.granted
                            ? access
                            : await request();
                          if (status.granted) {
                            setReady(false);
                            setOpen(true);
                          } else
                            setCameraError(
                              "Permita o acesso à câmera ou use a galeria.",
                            );
                        } catch {
                          setCameraError("Use a galeria neste aparelho.");
                        }
                      })()
                    }
                  />
                ))}
              <Button
                variant="outline"
                label="Galeria"
                onPress={() => void gallery()}
              />
            </View>
          ) : null}
          {image && !analyze.isSuccess && (
            <Card>
              <Toggle
                label="Autorizo enviar esta foto à OpenAI para reconhecer alimentos."
                value={consent}
                onChange={setConsent}
              />
              <Text size={12} tone="muted">
                A foto é processada sem EXIF e não fica anexada ao diário.
              </Text>
              <Button
                label={
                  analyze.isPending ? "Analisando…" : "Reconhecer alimentos"
                }
                disabled={!consent || analyze.isPending}
                onPress={() => analyze.mutate()}
              />
            </Card>
          )}
          {analyze.isError && (
            <Text accessibilityRole="alert" tone="warning">
              Não deu para analisar a foto. Tente novamente ou faça o registro
              manual.
            </Text>
          )}
          {analyze.isSuccess && !estimates.length && (
            <Text tone="muted">
              Nenhum alimento do catálogo foi confirmado. Escolha outra foto ou
              registre manualmente.
            </Text>
          )}
          {estimates.length > 0 && (
            <>
              <NumberWithUnit value={kg(totals.kcal)} unit="kcal estimadas" />
              <Text tone="muted">
                {kg(totals.protein)} g prot. · {kg(totals.carbs)} g carbo. ·{" "}
                {kg(totals.fat)} g gord.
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
                        ? "Confira o alimento e a porção"
                        : "Confira a porção"}
                    </Text>
                  </View>
                  <IconButton
                    label={`Diminuir ${item.name}`}
                    icon={Minus}
                    onPress={() =>
                      setAdjust({
                        ...adjust,
                        [item.foodId]: Math.max(0, item.grams - 10),
                      })
                    }
                  />
                  <Text>{item.grams} g</Text>
                  <IconButton
                    label={`Aumentar ${item.name}`}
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
              Não deu para registrar a refeição.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}
