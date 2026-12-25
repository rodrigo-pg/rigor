import { format } from "@rigor/i18n";
import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { ScanBarcode } from "lucide-react-native";
import { useState } from "react";
import { Platform, View } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
import {
  ActionTile,
  Button,
  Card,
  Display,
  Field,
  Header,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { useNutrition } from "..";
import { nutritionNumber } from "../presentation";
import { FullCamera } from "./full-camera";

const t = copy.foodCapture;

export function Barcode() {
  const [permission, request] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [code, setCode] = useState("");
  const [portion, setPortion] = useState("100");
  const data = useNutrition();
  const lookup = useMutation({
    mutationFn: async (value: string) => {
      const result = await api.v1.nutrition.foods
        .barcode({ code: value })
        .get();
      if (result.error || !result.data || "error" in result.data)
        throw new Error();
      return result.data;
    },
  });
  const find = (value: string) => {
    setCamera(false);
    setCode(value);
    lookup.mutate(value);
  };
  const grams = decimal(portion);
  const product = lookup.data;
  const valid = grams > 0 && grams <= 2000;
  const measured = (value: number) => Math.round((value * grams) / 10) / 10;
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/alimentacao");
  const openScanner = async () => {
    const access = permission?.granted ? permission : await request();
    if (access.granted) setCamera(true);
  };
  if (camera && permission?.granted)
    return (
      <FullCamera
        title={t.barcode}
        closeLabel={t.closeCamera}
        onClose={() => setCamera(false)}
        frame="barcode"
        hint={t.aim}
        camera={
          <CameraView
            style={{ flex: 1 }}
            barcodeScannerSettings={{
              barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
            }}
            onBarcodeScanned={({ data: value }) => {
              if (!lookup.isPending && /^\d{8,14}$/.test(value)) find(value);
            }}
          />
        }
      />
    );
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {copy.today.nutrition}
        </Header>
      }
    >
      <Display>{t.barcode}</Display>
      {!backendEnabled ? (
        <Card>
          <Text>{t.barcodeConnect}</Text>
        </Card>
      ) : (
        <>
          <Text tone="muted">{t.barcodeHint}</Text>
          {Platform.OS !== "web" && (
            <>
              <View style={row}>
                <ActionTile
                  label={t.scanWide}
                  glyph={ScanBarcode}
                  height={110}
                  onPress={() => void openScanner()}
                />
              </View>
              <Label>{t.orType}</Label>
            </>
          )}
          <Field
            label={t.code}
            keyboardType="number-pad"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, ""));
              lookup.reset();
            }}
            maxLength={14}
          />
          <Button
            label={lookup.isPending ? t.searching : t.search}
            disabled={lookup.isPending || !/^\d{8,14}$/.test(code)}
            onPress={() => find(code)}
          />
          {lookup.isError && (
            <Text accessibilityRole="alert" tone="warning">
              {t.unavailable}
            </Text>
          )}
          {product && (
            <Card>
              <Text weight="semibold">{product.name}</Text>
              <Text tone="muted">{t.source}</Text>
              <Field
                label={t.consumed}
                unit="g"
                keyboardType="decimal-pad"
                value={portion}
                onChangeText={setPortion}
              />
              {valid && (
                <Text>
                  {format(copy.foodDiary.preview, {
                    kcal: nutritionNumber(measured(product.kcal)),
                    protein: nutritionNumber(measured(product.protein)),
                  })}
                </Text>
              )}
              <Button
                label={t.logProduct}
                disabled={!valid || data.add.isPending || !data.profile}
                onPress={() =>
                  data.add.mutate(
                    {
                      slot: "Outro",
                      title: product.name,
                      kcal: measured(product.kcal),
                      protein: measured(product.protein),
                      carbs: measured(product.carbs),
                      fat: measured(product.fat),
                    },
                    { onSuccess: back },
                  )
                }
              />
              {data.add.isError && (
                <Text accessibilityRole="alert" tone="warning">
                  {t.logFailed}
                </Text>
              )}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
