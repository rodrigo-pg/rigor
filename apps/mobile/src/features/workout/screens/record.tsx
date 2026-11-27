import { kg } from "@rigor/domain";
import { sessionRecords } from "@rigor/domain/records";
import { router, useLocalSearchParams } from "expo-router";
import { X } from "lucide-react-native";
import { useWindowDimensions, View } from "react-native";
import {
  Bars,
  Button,
  Card,
  Display,
  IconButton,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { workouts } from "../store";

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
  return (
    <Screen
      header={<IconButton label="Fechar" icon={X} onPress={close} />}
      footer={
        <>
          <Button label="Voltar ao resumo" onPress={close} />
          {record && (
            <Button
              label="Compartilhar recorde"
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
          <Label tone="accent">Recorde · {record.exercise.name}</Label>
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
            Sua maior carga anterior era {kg(record.previous.loadKg)} kg.
          </Text>
          <Card>
            <Label>Melhores séries recentes</Label>
            <Bars values={record.trend} />
            <Text tone="success">
              +{kg(record.entry.loadKg - record.previous.loadKg)} kg
            </Text>
          </Card>
        </>
      ) : (
        <Text tone="muted">Este treino não tem um novo recorde de carga.</Text>
      )}
    </Screen>
  );
}
