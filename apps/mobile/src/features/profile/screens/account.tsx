import { format } from "@rigor/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Platform } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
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
import { resetSupplements } from "../../nutrition/supplements";
import { resetWater } from "../../nutrition/water";
import { resetOnboarding } from "../../onboarding";
import { resetPhotos } from "../../progress/photos";
import { resetMeasures } from "../../progress/screens/progress";
import { workouts } from "../../workout";
import { resetActivities } from "../../workout/activities";
import { localGyms } from "../gyms";
import { disablePush } from "../push";
import { AnalyticsToggle } from "./analytics-toggle";
import { Consents } from "./consents";
import { PushToggle } from "./push-toggle";

const s = copy.settings;

export function AccountSettings() {
  const cache = useQueryClient();
  const [confirm, set] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exportState, setExportState] = useState("");
  const exportData = async () => {
    setBusy(true);
    setError("");
    setExportState(s.preparing);
    try {
      const requested = await api.v1.me.export.post();
      if (requested.error || !requested.data || !("id" in requested.data))
        throw new Error();
      const id = requested.data.id;
      let url: string | null = null;
      for (let attempt = 0; attempt < 40 && !url; attempt++) {
        const current = await api.v1.me.exports({ id }).get();
        if (current.error || !current.data || !("status" in current.data))
          throw new Error();
        if (
          current.data.status === "failed" ||
          current.data.status === "expired"
        )
          throw new Error();
        url = current.data.url;
        if (!url) await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      if (!url) {
        setExportState(s.exportPending);
        return;
      }
      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = url;
        link.download = "rigor-dados.zip";
        link.click();
      } else {
        if (!(await Sharing.isAvailableAsync())) throw new Error();
        const file = new File(Paths.cache, "rigor-dados.zip");
        try {
          if (file.exists) file.delete();
          await File.downloadFileAsync(url, file);
          await Sharing.shareAsync(file.uri, {
            mimeType: "application/zip",
            UTI: "public.zip-archive",
          });
        } finally {
          if (file.exists) file.delete();
        }
      }
      setExportState("");
    } catch {
      setExportState("");
      setError(s.exportFailed);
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
        if (result.error) throw new Error(s.deleteFailed);
      } else if (workouts.getState().active?.queue.length)
        throw new Error(s.syncFirst);
      if (!remove) await disablePush();
      else await storage.removeItem("rigor-push-device");
      if (supabase) {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error && !remove) throw error;
      }
      await cache.cancelQueries();
      cache.clear();
      resetOnboarding();
      resetNutrition();
      resetWater();
      resetSupplements();
      resetActivities();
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
          "rigor-water-v1",
          "rigor-supplements-v1",
          "rigor-activities-v1",
          "rigor-meal-plans-v1",
          "rigor-gyms-v1",
        ].map((key) => storage.removeItem(key)),
      );
      router.replace("/bem-vindo");
    } catch (err) {
      setError(err instanceof Error ? err.message : s.failed);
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
          {s.title}
        </Header>
      }
    >
      <Display>{s.myAccount}</Display>
      <Button
        variant="outline"
        label={s.signOut}
        disabled={busy}
        onPress={() => void run(false)}
      />
      {backendEnabled && (
        <Button
          label={s.export}
          variant="outline"
          disabled={busy}
          onPress={() => void exportData()}
        />
      )}
      {!!exportState && (
        <Text tone="muted" accessibilityLiveRegion="polite">
          {exportState}
        </Text>
      )}
      {backendEnabled && <PushToggle />}
      <AnalyticsToggle />
      {backendEnabled && <Consents />}
      {backendEnabled && (
        <Card>
          <Text weight="semibold">{s.deleteTitle}</Text>
          <Text tone="muted">{s.deleteWarning}</Text>
          <Field
            label={format(s.deletePrompt, { word: s.deleteWord })}
            autoCapitalize="characters"
            value={confirm}
            onChangeText={set}
          />
          <Button
            label={s.deleteButton}
            disabled={confirm.trim().toUpperCase() !== s.deleteWord || busy}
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
