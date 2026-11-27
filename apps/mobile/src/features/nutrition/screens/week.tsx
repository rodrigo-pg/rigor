import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { View } from "react-native";
import {
  Bars,
  Button,
  Card,
  Display,
  fill,
  Header,
  Icon,
  Label,
  row,
  Screen,
  Text,
} from "../../../ui";
import { useWeeklyReview } from "../week";

const number = (value: number) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
const signed = (value: number) => `${value > 0 ? "+" : ""}${number(value)}`;
export function Week() {
  const { review, query, save } = useWeeklyReview();
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/hoje/alimentacao");
  return (
    <Screen
      header={<Header back={back}>Semana</Header>}
      footer={
        review ? (
          <>
            {save.isError && (
              <Text tone="warning">
                Não deu para salvar a decisão. Atualize a revisão e tente
                novamente.
              </Text>
            )}
            {review.accepted ? (
              <Button label="Voltar para alimentação" onPress={back} />
            ) : (
              <>
                <Button
                  label={review.change ? "Aplicar ajuste" : "Ok, manter"}
                  disabled={save.isPending}
                  onPress={() =>
                    save.mutate({
                      id: review.id,
                      decision: review.change ? "apply" : "keep",
                      expectedChange: review.change,
                    })
                  }
                />
                {!!review.change && (
                  <Button
                    label="Manter a meta atual"
                    variant="ghost"
                    disabled={save.isPending}
                    onPress={() =>
                      save.mutate({
                        id: review.id,
                        decision: "keep",
                        expectedChange: review.change,
                      })
                    }
                  />
                )}
              </>
            )}
          </>
        ) : undefined
      }
    >
      {query.isError ? (
        <>
          <Text tone="warning">Não deu para carregar a revisão.</Text>
          <Button
            label="Tentar novamente"
            onPress={() => void query.refetch()}
          />
        </>
      ) : review ? (
        <>
          <Label tone="accent">
            Ajuste semanal ·{" "}
            {new Date(`${review.end}T12:00:00Z`).toLocaleDateString("pt-BR", {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })}
          </Label>
          <Display size={40}>
            {review.status === "insufficient"
              ? "Mais registros,\nmelhor leitura"
              : review.status === "in_range"
                ? "Peso no\nritmo certo"
                : review.change
                  ? "Hora de um\npequeno ajuste"
                  : "Vamos acompanhar\nmais uma semana"}
          </Display>
          <Card>
            <View
              style={{
                ...row,
                flexWrap: "wrap",
                justifyContent: "space-between",
              }}
            >
              <Text tone="muted">Média de peso</Text>
              <Text
                weight="semibold"
                tone={review.status === "in_range" ? "success" : "text"}
              >
                {review.trend === null
                  ? "Sem tendência estimada"
                  : `${signed(review.trend)} kg/semana`}
              </Text>
            </View>
            {review.chart.some((item) => item.kg !== null) && (
              <>
                <Bars values={review.chart.map((item) => item.kg ?? 0)} />
                <View style={{ ...row, justifyContent: "space-around" }}>
                  {review.chart.map((item, index) => (
                    <Text
                      key={item.start}
                      size={11}
                      tone="muted"
                      accessibilityLabel={`Semana ${index + 1}: ${item.kg === null ? "sem pesagem" : `${number(item.kg)} kg`}`}
                    >
                      s{index + 1}
                    </Text>
                  ))}
                </View>
              </>
            )}
            <Text tone="muted" size={12}>
              Meta: {signed(review.low)} a {signed(review.high)} kg por semana.
            </Text>
          </Card>
          <View style={{ ...row, alignItems: "stretch" }}>
            <Card style={fill}>
              <Text tone="muted" size={12}>
                Na meta
              </Text>
              <Display size={29} tone="success">
                {review.onTarget} de 7 dias
              </Display>
              <Text tone="muted" size={12}>
                {review.loggedDays} dias registrados
              </Text>
            </Card>
            <Card style={fill}>
              <Text tone="muted" size={12}>
                Proteína média
              </Text>
              <Display
                size={29}
                tone={
                  review.protein !== null &&
                  review.protein >= review.proteinTarget
                    ? "success"
                    : "accent"
                }
              >
                {review.protein === null ? "—" : `${review.protein} g`}
              </Display>
              <Text tone="muted" size={12}>
                meta {review.proteinTarget} g
              </Text>
            </Card>
          </View>
          <Card tone="iceSurface" style={{ ...row, alignItems: "flex-start" }}>
            <Icon glyph={Sparkles} tone="ice" size={20} />
            <Text style={fill}>
              {review.accepted === "apply"
                ? `Ajuste aplicado: ${signed(review.change)} kcal por dia.`
                : review.accepted === "keep"
                  ? "Você manteve a meta atual."
                  : review.status === "insufficient"
                    ? "Mantemos sua meta. Registre refeições em pelo menos quatro dias da semana e pese-se em quatro dias diferentes nos últimos 14 dias."
                    : review.change
                      ? `Sugerimos ${signed(review.change)} kcal por dia. No descanso: ${number(review.currentKcal)} → ${number(review.proposedKcal)} kcal.`
                      : `Mantemos ${number(review.currentKcal)} kcal na meta de descanso.`}
            </Text>
          </Card>
          <Text tone="muted" size={12}>
            A revisão é semanal e não substitui orientação nutricional.
          </Text>
        </>
      ) : (
        <Text tone="muted">
          {query.isPending && query.fetchStatus !== "idle"
            ? "Carregando…"
            : "Configure a alimentação para ver sua revisão."}
        </Text>
      )}
    </Screen>
  );
}
