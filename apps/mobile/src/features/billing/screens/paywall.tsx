import { sessionVolume } from "@rigor/domain";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { Check, RefreshCw, RotateCcw, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { track } from "../../../lib/analytics";
import { copy, locale } from "../../../lib/i18n";
import { failureCode } from "../../../lib/sentry";
import {
  Bars,
  Button,
  Card,
  Display,
  fill,
  Icon,
  IconButton,
  Label,
  ListLink,
  Loading,
  Option,
  Ring,
  row,
  Screen,
  Text,
  useColors,
} from "../../../ui";
import { workouts } from "../../workout";
import { useBillingStatus, useOfferings, usePurchase } from "..";
import { purchasesAvailable } from "../purchases";

const b = copy.billing;
const close = () =>
  router.canGoBack() ? router.back() : router.replace("/hoje");
export function QuotaWarning({
  quota,
}: {
  quota: { used: number; limit: number; remaining: number };
}) {
  return (
    <Card tone="dangerSurface" style={row}>
      <Ring progress={quota.used / quota.limit} tone="primary" size={44} />
      <View style={fill}>
        <Text weight="semibold">
          {quota.remaining ? b.lastFree : b.freeOver}
        </Text>
        <Text size={13} tone="muted">
          {b.keepsRunning}
        </Text>
      </View>
      <Button
        label={b.see}
        variant="ghost"
        onPress={() => router.push("/paywall")}
      />
    </Card>
  );
}
export function Paywall() {
  const status = useBillingStatus();
  const offers = useOfferings();
  const buy = usePurchase();
  const [selected, pick] = useState<string>();
  const [message, setMessage] = useState("");
  const history = workouts((s) => s.history);
  const available = offers.data ?? [];
  useEffect(() => track("paywall_viewed"), []);
  const current =
    available.find((item) => item.identifier === selected) ??
    available.find((item) => item.packageType === "ANNUAL") ??
    available[0];
  const perform = (action: Parameters<typeof buy.mutate>[0]) => {
    setMessage("");
    buy.mutate(action, {
      onSuccess: (result) => {
        if (result?.premium) router.replace("/assinatura-ativa");
        else if (result) setMessage(b.noActive);
      },
      onError: (err) =>
        setMessage(
          err instanceof Error && !purchasesAvailable
            ? err.message
            : b.confirmFailed,
        ),
    });
  };
  return (
    <Screen
      header={<IconButton label={b.close} icon={X} onPress={close} />}
      footer={
        <>
          {message && (
            <Text accessibilityRole="alert" tone="warning" size={13}>
              {message}
            </Text>
          )}
          {status.data?.premium ? (
            <Button
              label={b.viewSubscription}
              onPress={() => router.replace("/assinatura-ativa")}
            />
          ) : (
            <Button
              label={buy.isPending ? b.confirming : b.subscribe}
              disabled={
                !current || buy.isPending || !status.data?.purchasesEnabled
              }
              onPress={() => {
                if (current) perform({ type: "purchase", item: current });
              }}
            />
          )}
        </>
      }
    >
      <Label tone="accent">
        {status.data?.freeQuota.remaining === 0
          ? format(b.quotaOver, { limit: status.data.freeQuota.limit })
          : b.premium}
      </Label>
      <Display size={48}>{b.headline}</Display>
      {history.length > 0 && (
        <Card>
          <Text size={13} tone="muted">
            {b.recentVolume}
          </Text>
          <Bars values={history.slice(0, 5).reverse().map(sessionVolume)} />
        </Card>
      )}
      {b.benefits.map((benefit) => (
        <View style={row} key={benefit}>
          <Icon glyph={Check} tone="success" />
          <Text style={fill}>{benefit}</Text>
        </View>
      ))}
      {available.map((item) => (
        <Option
          key={item.identifier}
          selected={item.identifier === current?.identifier}
          title={item.packageType === "ANNUAL" ? b.annual : b.monthly}
          description={format(
            item.packageType === "ANNUAL" ? b.billedYear : b.billedMonth,
            { price: item.product.priceString },
          )}
          onPress={() => pick(item.identifier)}
        />
      ))}
      {!purchasesAvailable ? (
        <Card>
          <Text tone="muted">{b.storeOnly}</Text>
        </Card>
      ) : offers.isFetching ? (
        <Loading label={b.loadingPrices} shape="options" count={2} />
      ) : offers.isError ? (
        <>
          <Button
            label={b.retryPlans}
            variant="outline"
            onPress={() => void offers.refetch()}
          />
          <Text size={12} tone="muted" style={{ textAlign: "center" }}>
            {failureCode(offers.error)}
          </Text>
        </>
      ) : !available.length ? (
        <Text tone="muted">{b.noPlans}</Text>
      ) : null}
      {purchasesAvailable && status.data?.purchasesEnabled && (
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <ListLink
            glyph={RotateCcw}
            title={b.restore}
            onPress={() => {
              if (!buy.isPending) perform({ type: "restore" });
            }}
          />
          <ListLink
            glyph={RefreshCw}
            title={b.verify}
            onPress={() => {
              if (!buy.isPending) perform({ type: "sync" });
            }}
          />
        </Card>
      )}
      <Text size={12} tone="muted">
        {b.renewal}
      </Text>
      <LegalNotice />
    </Screen>
  );
}
/** "By subscribing you agree to the Terms and Privacy Policy" with links. */
export function LegalNotice() {
  const link = (label: string, url?: string) =>
    url ? (
      <Text
        size={12}
        tone="accent"
        accessibilityRole="link"
        onPress={() => void Linking.openURL(url).catch(() => undefined)}
      >
        {label}
      </Text>
    ) : (
      label
    );
  return (
    <Text size={12} tone="muted" style={{ textAlign: "center" }}>
      {b.agreePrefix}
      {link(b.terms, process.env.EXPO_PUBLIC_TERMS_URL)}
      {b.agreeAnd}
      {link(b.privacy, process.env.EXPO_PUBLIC_PRIVACY_URL)}.
    </Text>
  );
}
export function ActiveSubscription() {
  // `inicio` = arrived right after subscribing in onboarding.
  const { inicio } = useLocalSearchParams<{ inicio?: string }>();
  const status = useBillingStatus();
  const colors = useColors();
  const result = status.data;
  const start = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace("/hoje");
  };
  return (
    <Screen
      bodyStyle={{ justifyContent: "center", gap: 24 }}
      footer={
        <Button
          label={inicio ? copy.plan.start : b.backToWorkout}
          onPress={inicio ? start : close}
        />
      }
    >
      {result?.premium ? (
        <>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 40,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.primary,
            }}
          >
            <Icon glyph={Check} tone="onPrimary" size={36} />
          </View>
          <Display size={56}>{b.welcome}</Display>
          <Text size={16}>{b.continues}</Text>
          <Card>
            <View style={row}>
              <Text style={fill}>{b.plan}</Text>
              <Text tone="muted">
                {result.productId?.includes("annual")
                  ? b.annual
                  : result.productId?.includes("monthly")
                    ? b.monthly
                    : "Premium"}
              </Text>
            </View>
            {result.expiresAt && (
              <View style={row}>
                <Text style={fill}>
                  {result.trial ? b.trialUntil : b.accessUntil}
                </Text>
                <Text tone="muted">
                  {new Date(result.expiresAt).toLocaleDateString(locale)}
                </Text>
              </View>
            )}
            {result.billingIssue && (
              <Text tone="warning">{b.paymentIssue}</Text>
            )}
            {result.manageUrl && (
              <ListLink
                title={b.manage}
                onPress={() => {
                  if (result.manageUrl)
                    void Linking.openURL(result.manageUrl).catch(
                      () => undefined,
                    );
                }}
              />
            )}
          </Card>
        </>
      ) : (
        <>
          <Display>{b.subscription}</Display>
          {status.isError ? (
            <>
              <Text tone="warning" accessibilityRole="alert">
                {b.statusFailed}
              </Text>
              <Button
                label={copy.retry}
                variant="outline"
                onPress={() => void status.refetch()}
              />
            </>
          ) : status.isFetching ? (
            <Loading label={b.checking} />
          ) : (
            <>
              <Text tone="muted">{b.noneConfirmed}</Text>
              <Button
                label={b.seePlans}
                variant="outline"
                onPress={() => router.replace("/paywall")}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
}
