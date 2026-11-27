import { useQueryClient } from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Platform } from "react-native";
import { api } from "../../../lib/api";
import { storage } from "../../../lib/storage";
import { backendEnabled, supabase } from "../../../lib/supabase";
import {
  Button,
  Card,
  Display,
  Field,
  Header,
  Screen,
  Text,
} from "../../../ui";
import { resetNutrition } from "../../nutrition";
import { resetOnboarding } from "../../onboarding";
import { resetPhotos } from "../../progress/photos";
import { resetMeasures } from "../../progress/screens/progress";
import { workouts } from "../../workout";
import { localGyms } from "../gyms";

export function AccountSettings() {
  const cache = useQueryClient();
  const [confirm, set] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const exportData = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.v1.me.export.post();
      if (result.error || !result.data || !("zip" in result.data))
        throw new Error();
      if (Platform.OS === "web") {
        const source = atob(result.data.zip);
        const url = URL.createObjectURL(
          new Blob([Uint8Array.from(source, (char) => char.charCodeAt(0))], {
            type: "application/zip",
          }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = result.data.filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else {
        if (!(await Sharing.isAvailableAsync())) throw new Error();
        const file = new File(Paths.cache, "rigor-dados.zip");
        try {
          file.write(result.data.zip, { encoding: "base64" });
          await Sharing.shareAsync(file.uri, {
            mimeType: "application/zip",
            UTI: "public.zip-archive",
          });
        } finally {
          if (file.exists) file.delete();
        }
      }
    } catch {
      setError("Não deu para exportar seus dados. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };
  const run = async (remove: boolean) => {
    setBusy(true);
    setError("");
    try {
      if (remove) {
        const result = await api.v1.me.delete();
        if (result.error)
          throw new Error("Não deu para concluir a exclusão. Tente novamente.");
      } else if (workouts.getState().active?.queue.length)
        throw new Error(
          "Sincronize suas séries antes de sair para não perder registros.",
        );
      if (supabase) {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error && !remove) throw error;
      }
      await cache.cancelQueries();
      cache.clear();
      resetOnboarding();
      resetNutrition();
      resetMeasures();
      resetPhotos();
      localGyms.setState({ items: [] });
      workouts.setState({
        active: undefined,
        history: [],
        duration: undefined,
        syncing: false,
        syncError: undefined,
      });
      await Promise.all(
        [
          "rigor-onboarding-v1",
          "rigor-workouts-v1",
          "rigor-measures-v1",
          "rigor-nutrition-v1",
          "rigor-meal-plans-v1",
          "rigor-gyms-v1",
        ].map((key) => storage.removeItem(key)),
      );
      router.replace("/bem-vindo");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu para concluir.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      header={
        <Header
          back={() =>
            router.canGoBack() ? router.back() : router.replace("/perfil")
          }
        >
          Conta
        </Header>
      }
    >
      <Display>Minha conta</Display>
      <Button
        variant="outline"
        label="Sair"
        disabled={busy}
        onPress={() => void run(false)}
      />
      {backendEnabled && (
        <Button
          label="Exportar meus dados"
          variant="outline"
          disabled={busy}
          onPress={() => void exportData()}
        />
      )}
      {backendEnabled && (
        <Card>
          <Text weight="semibold">Excluir conta</Text>
          <Text tone="muted">
            A exclusão é permanente. Ela não cancela assinaturas: gerencie sua
            assinatura na App Store ou no Google Play.
          </Text>
          <Field
            label="Digite EXCLUIR para confirmar"
            autoCapitalize="characters"
            value={confirm}
            onChangeText={set}
          />
          <Button
            label="Excluir conta"
            disabled={confirm !== "EXCLUIR" || busy}
            onPress={() => void run(true)}
          />
        </Card>
      )}
      {error && (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      )}
    </Screen>
  );
}
