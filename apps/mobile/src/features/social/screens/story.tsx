import { kg, sessionVolume } from "@rigor/domain";
import { sessionRecords } from "@rigor/domain/records";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { X } from "lucide-react-native";
import { type ComponentRef, useRef, useState } from "react";
import { Image, Platform, View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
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
import { workouts } from "../../workout";

const templates = ["Story", "Progressão", "Feed", "Sobre foto"] as const;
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
  const [template, setTemplate] = useState<(typeof templates)[number]>("Story");
  const [sticker, setSticker] = useState("Rigor fica.");
  const [custom, setCustom] = useState("");
  const [photo, setPhoto] = useState<string>();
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
        setTemplate("Sobre foto");
      }
    } catch {
      setMessage("Não deu para abrir suas fotos.");
    }
  };
  const render = async () => {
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
        height: template === "Feed" ? 1080 : 1920,
      });
      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = "rigor-treino.png";
        link.click();
      } else
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartilhar treino",
          UTI: "public.png",
        });
    } catch {
      setMessage("Não deu para exportar a imagem. Tente de novo.");
    } finally {
      if (uri && Platform.OS !== "web") releaseCapture(uri);
      setBusy(false);
    }
  };
  const number = session
    ? template === "Feed"
      ? `${session.entries.length} séries`
      : record
        ? `${kg(record.entry.loadKg)} kg × ${record.entry.reps}`
        : `${kg(sessionVolume(session))} kg`
    : "";
  return (
    <Screen
      header={
        <View style={{ ...row, paddingHorizontal: 12 }}>
          <Display size={34} style={fill}>
            Compartilhar
          </Display>
          <IconButton label="Fechar" icon={X} onPress={close} />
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
                  ? "Preparando imagem…"
                  : Platform.OS === "web"
                    ? "Baixar imagem"
                    : "Compartilhar imagem"
              }
              disabled={
                busy || (template === "Sobre foto" && (!photo || !imageReady))
              }
              onPress={() => void render()}
            />
            {template === "Sobre foto" && !photo && (
              <Button
                label="Escolher foto"
                variant="outline"
                onPress={() => void pick()}
              />
            )}
          </>
        ) : undefined
      }
    >
      {session ? (
        <>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {templates.map((name) => (
              <Chip
                key={name}
                label={name}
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
                aspectRatio: template === "Feed" ? 1 : 9 / 16,
                backgroundColor:
                  template === "Sobre foto" ? c.raised : c.background,
                overflow: "hidden",
                justifyContent: "space-between",
                padding: 16,
              }}
            >
              {template === "Sobre foto" && photo && (
                <Image
                  accessible={false}
                  source={{ uri: photo }}
                  onLoad={() => setImageReady(true)}
                  onError={() => {
                    setImageReady(false);
                    setMessage("Não deu para carregar esta foto.");
                  }}
                  style={{
                    position: "absolute",
                    width: "100%",
                    height: "100%",
                    top: 0,
                    left: 0,
                  }}
                  resizeMode="cover"
                />
              )}
              <View
                style={{
                  alignSelf:
                    template === "Sobre foto" ? "flex-end" : "flex-start",
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  backgroundColor:
                    template === "Sobre foto" ? c.primary : c.background,
                }}
              >
                <Text
                  weight="semibold"
                  size={11}
                  tone={template === "Sobre foto" ? "onPrimary" : "accent"}
                >
                  {sticker === "Texto" ? custom : sticker}
                </Text>
              </View>
              <View
                style={{
                  gap: 6,
                  backgroundColor:
                    template === "Sobre foto" ? c.background : "transparent",
                  borderRadius: 12,
                  padding: template === "Sobre foto" ? 12 : 0,
                }}
              >
                <Label>{record?.exercise.name ?? session.day.focus}</Label>
                <Display size={template === "Feed" ? 40 : 46}>
                  {template === "Progressão" && record
                    ? `+${kg(record.entry.loadKg - record.previous.loadKg)} kg`
                    : number}
                </Display>
                {template === "Progressão" && record ? (
                  <Bars values={record.trend} />
                ) : (
                  <Text tone="muted" size={12}>
                    {template === "Sobre foto" && !photo
                      ? "Adicione uma foto"
                      : `Treino ${session.day.label} · ${session.entries.length} séries`}
                  </Text>
                )}
                <View style={row}>
                  <Symbol width={25} />
                  <Display size={20}>Rigor</Display>
                </View>
              </View>
            </View>
          </Card>
          {template === "Sobre foto" && photo && (
            <Button
              label="Trocar foto"
              variant="outline"
              onPress={() => void pick()}
            />
          )}
          <Label>Figurinhas</Label>
          <View style={{ ...row, flexWrap: "wrap" }}>
            {["Rigor fica.", record ? "PR" : "Treino feito", "Texto"].map(
              (item) => (
                <Chip
                  key={item}
                  label={item === "Texto" ? "+ Texto" : item}
                  selected={sticker === item}
                  onPress={() => setSticker(item)}
                />
              ),
            )}
          </View>
          {sticker === "Texto" && (
            <Field
              label="Texto da figurinha"
              value={custom}
              maxLength={32}
              onChangeText={setCustom}
            />
          )}
          <Button
            label="Publicar no grupo"
            variant="outline"
            onPress={() =>
              router.push({
                pathname: "/social",
                params: { sessionId: session.id },
              })
            }
          />
        </>
      ) : (
        <Card>
          <Text tone="muted">Conclua um treino para criar uma imagem.</Text>
        </Card>
      )}
    </Screen>
  );
}
