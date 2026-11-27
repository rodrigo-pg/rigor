import { kg } from "@rigor/domain";
import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import {
  Button,
  Card,
  Display,
  Field,
  Header,
  Screen,
  Text,
} from "../../../ui";
import { decimal } from "../../onboarding";
import { useNutrition } from "..";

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
    router.canGoBack() ? router.back() : router.replace("/hoje/alimentacao");
  return (
    <Screen header={<Header back={back}>Alimentação</Header>}>
      <Display>Código de barras</Display>
      {!backendEnabled ? (
        <Card>
          <Text>Conecte o app à API para consultar produtos.</Text>
        </Card>
      ) : (
        <>
          <Text tone="muted">
            Leia o código da embalagem ou digite os números.
          </Text>
          {camera && permission?.granted ? (
            <View style={{ height: 250, overflow: "hidden", borderRadius: 12 }}>
              <CameraView
                style={{ flex: 1 }}
                barcodeScannerSettings={{
                  barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
                }}
                onBarcodeScanned={({ data: value }) => {
                  if (!lookup.isPending && /^\d{8,14}$/.test(value))
                    find(value);
                }}
              />
            </View>
          ) : (
            Platform.OS !== "web" && (
              <Button
                label="Abrir leitor"
                variant="outline"
                onPress={() =>
                  void (async () => {
                    const access = permission?.granted
                      ? permission
                      : await request();
                    if (access.granted) setCamera(true);
                  })()
                }
              />
            )
          )}
          <Field
            label="Código da embalagem"
            keyboardType="number-pad"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, ""));
              lookup.reset();
            }}
            maxLength={14}
          />
          <Button
            label={lookup.isPending ? "Buscando…" : "Buscar produto"}
            disabled={lookup.isPending || !/^\d{8,14}$/.test(code)}
            onPress={() => find(code)}
          />
          {lookup.isError && (
            <Text accessibilityRole="alert" tone="warning">
              Produto indisponível ou sem tabela nutricional completa. Confira o
              código ou registre manualmente.
            </Text>
          )}
          {product && (
            <Card>
              <Text weight="semibold">{product.name}</Text>
              <Text tone="muted">
                Fonte: Open Food Facts · confira a embalagem.
              </Text>
              <Field
                label="Quantidade consumida"
                unit="g"
                keyboardType="decimal-pad"
                value={portion}
                onChangeText={setPortion}
              />
              {valid && (
                <Text>
                  {kg(measured(product.kcal))} kcal ·{" "}
                  {kg(measured(product.protein))} g proteína
                </Text>
              )}
              <Button
                label="Registrar produto"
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
                  Não deu para registrar o produto.
                </Text>
              )}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
