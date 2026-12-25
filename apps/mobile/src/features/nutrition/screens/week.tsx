import { format } from "@rigor/i18n";
import { router } from "expo-router";
import { CalendarClock, Sparkles } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
import { backendEnabled } from "../../../lib/supabase";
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
  useColors,
} from "../../../ui";
import { useWeeklyReview } from "../week";

const t = copy.nutritionWeek;
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  .format;
// Explicit sign instead of Intl `signDisplay`, which Hermes doesn't support
// everywhere (it threw when the screen opened).
const signed = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${number(Math.abs(value))}`;
const date = new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
}).format;
export function Week() {
  const { review, query, save, hasProfile } = useWeeklyReview();
  const colors = useColors();
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/alimentacao");
  return (
    <Screen
      header={
        <Header back={back} backLabel={copy.groups.back}>
          {t.title}
        </Header>
      }
      footer={
        review ? (
          <>
            {save.isError && (
              <Text tone="warning" accessibilityRole="alert">
                {t.saveFailed}
              </Text>
            )}
            {review.accepted ? (
              <Button label={t.back} onPress={back} />
            ) : (
              <>
                <Button
                  label={review.change ? t.apply : t.okay}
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
                    label={t.keep}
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
          <Text tone="warning" accessibilityRole="alert">
            {t.loadFailed}
          </Text>
          <Button label={copy.retry} onPress={() => void query.refetch()} />
        </>
      ) : review ? (
        <>
          <Label tone="accent">
            {format(t.date, {
              date: date(new Date(`${review.end}T12:00:00Z`)),
            })}
          </Label>
          <Display size={40}>
            {review.status === "insufficient"
              ? t.insufficient
              : review.status === "in_range"
                ? t.inRange
                : review.change
                  ? t.adjust
                  : t.wait}
          </Display>
          <Card>
            <View
              style={{
                ...row,
                flexWrap: "wrap",
                justifyContent: "space-between",
              }}
            >
              <Text tone="muted">{t.mean}</Text>
              <Text
                weight="semibold"
                tone={review.status === "in_range" ? "success" : "text"}
              >
                {review.trend === null
                  ? t.noTrend
                  : format(t.trend, { value: signed(review.trend) })}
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
                      accessibilityLabel={format(t.chartLabel, {
                        week: index + 1,
                        value:
                          item.kg === null
                            ? t.noWeight
                            : `${number(item.kg)} kg`,
                      })}
                    >
                      {format(t.chartTick, { week: index + 1 })}
                    </Text>
                  ))}
                </View>
              </>
            )}
            <Text tone="muted" size={12}>
              {format(t.range, {
                low: signed(review.low),
                high: signed(review.high),
              })}
            </Text>
          </Card>
          <View style={{ ...row, alignItems: "stretch" }}>
            <Card style={fill}>
              <Text tone="muted" size={12}>
                {t.onTarget}
              </Text>
              <Display size={29} tone="success">
                {format(t.days, { count: review.onTarget })}
              </Display>
              <Text tone="muted" size={12}>
                {review.loggedDays === 1
                  ? t.loggedOne
                  : format(t.logged, { count: review.loggedDays })}
              </Text>
            </Card>
            <Card style={fill}>
              <Text tone="muted" size={12}>
                {t.protein}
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
                {review.protein === null ? "—" : `${number(review.protein)} g`}
              </Display>
              <Text tone="muted" size={12}>
                {format(t.proteinTarget, {
                  value: number(review.proteinTarget),
                })}
              </Text>
            </Card>
          </View>
          <Card tone="iceSurface" style={{ ...row, alignItems: "flex-start" }}>
            <Icon glyph={Sparkles} tone="ice" size={20} />
            <Text style={fill}>
              {review.accepted === "apply"
                ? format(t.applied, { change: signed(review.change) })
                : review.accepted === "keep"
                  ? t.kept
                  : review.status === "insufficient"
                    ? t.needData
                    : review.change
                      ? format(t.proposed, {
                          change: signed(review.change),
                          current: number(review.currentKcal),
                          proposed: number(review.proposedKcal),
                        })
                      : format(t.unchanged, {
                          current: number(review.currentKcal),
                        })}
            </Text>
          </Card>
          <Text tone="muted" size={12}>
            {t.advice}
          </Text>
        </>
      ) : query.isPending && query.fetchStatus !== "idle" ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ alignItems: "center", gap: 14, paddingTop: 80 }}
        >
          <ActivityIndicator color={colors.primary} />
          <Text tone="muted">{t.loading}</Text>
        </View>
      ) : (
        <Card style={{ ...row, alignItems: "flex-start" }}>
          <Icon glyph={CalendarClock} tone="ice" size={20} />
          <Text style={fill}>
            {backendEnabled && hasProfile ? t.empty : t.setup}
          </Text>
        </Card>
      )}
    </Screen>
  );
}
