import { kg } from "@rigor/domain";
import { sessionRecords } from "@rigor/domain/records";
import { exerciseName, format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { X } from "lucide-react-native";
import { useEffect } from "react";
import { useWindowDimensions, View } from "react-native";
import { haptic } from "../../../lib/haptics";
import { copy, locale } from "../../../lib/i18n";
import {
  Bars,
  Button,
  Card,
  Celebration,
  Display,
  IconButton,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { workouts } from "../store";

const r = copy.record;

export function RecordScreen() {
  const { sessionId, exerciseId } = useLocalSearchParams<{
    sessionId: string;
    exerciseId?: string;
  }>();
  const history = workouts((s) => s.history);
  const session = history.find((item) => item.id === sessionId);
  const records = session ? sessionRecords(session, history) : [];
  const record =
    records.find((item) => item.exercise.id === exerciseId) ?? records[0];
  const { width } = useWindowDimensions();
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/hoje");
  // A record: double buzz once, plus confetti.
  useEffect(() => {
    if (record) haptic.celebrate();
  }, [record]);
  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={<IconButton label={r.close} icon={X} onPress={close} />}
        footer={
          <>
            <Button label={r.back} onPress={close} />
            {record && (
              <Button
                label={r.share}
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: "/editor-story",
                    params: { sessionId, exerciseId: record.exercise.id },
                  })
                }
              />
            )}
          </>
        }
      >
        {record ? (
          <>
            <Label tone="accent">
              {format(r.title, { name: exerciseName(locale, record.exercise) })}
            </Label>
            <View style={{ ...row, alignItems: "baseline", flexWrap: "wrap" }}>
              <Display size={Math.min(156, width * 0.36)}>
                {kg(record.entry.loadKg)}
              </Display>
              <View>
                <Display size={28} tone="muted">
                  kg
                </Display>
                <Display size={42}>× {record.entry.reps}</Display>
              </View>
            </View>
            <Text size={18} weight="semibold">
              {format(r.previous, { kg: kg(record.previous.loadKg) })}
            </Text>
            <Card>
              <Label>{r.recent}</Label>
              <Bars values={record.trend} />
              <Text tone="success">
                +{kg(record.entry.loadKg - record.previous.loadKg)} kg
              </Text>
            </Card>
          </>
        ) : (
          <Text tone="muted">{r.none}</Text>
        )}
      </Screen>
      {record && <Celebration />}
    </View>
  );
}
