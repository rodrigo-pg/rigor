import { sessionVolume } from "@rigor/domain";
import { router } from "expo-router";
import { Check, X } from "lucide-react-native";
import { useState } from "react";
import { Linking, View } from "react-native";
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
          {quota.remaining
            ? "Último treino grátis"
            : "Seus treinos grátis acabaram"}
        </Text>
        <Text size={13} tone="muted">
          O Premium mantém seu plano rodando.
        </Text>
      </View>
      <Button
        label="Ver"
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
  const current =
    available.find((item) => item.identifier === selected) ??
    available.find((item) => item.packageType === "ANNUAL") ??
    available[0];
  const perform = (action: Parameters<typeof buy.mutate>[0]) => {
    setMessage("");
    buy.mutate(action, {
      onSuccess: (result) => {
        if (result?.premium) router.replace("/assinatura-ativa");
        else if (result)
          setMessage("Nenhuma assinatura ativa foi confirmada pela loja.");
      },
      onError: (err) =>
        setMessage(
          err instanceof Error && !purchasesAvailable
            ? err.message
            : "Não deu para confirmar a assinatura. Tente verificar de novo.",
        ),
    });
  };
  return (
    <Screen
      header={<IconButton label="Fechar" icon={X} onPress={close} />}
      footer={
        <>
          {message && (
            <Text accessibilityRole="alert" tone="warning" size={13}>
              {message}
            </Text>
          )}
          {status.data?.premium ? (
            <Button
              label="Ver assinatura"
              onPress={() => router.replace("/assinatura-ativa")}
            />
          ) : (
            <Button
              label={buy.isPending ? "Confirmando…" : "Assinar Premium"}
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
          ? `Seus ${status.data.freeQuota.limit} treinos grátis acabaram`
          : "Rigor Premium"}
      </Label>
      <Display size={48}>{"Seu plano não\npara aqui."}</Display>
      {history.length > 0 && (
        <Card>
          <Text size={13} tone="muted">
            Volume nos últimos treinos
          </Text>
          <Bars values={history.slice(0, 5).reverse().map(sessionVolume)} />
        </Card>
      )}
      {[
        "Continue seu plano após a cota grátis",
        "Progressão automática em todo treino",
        "Entenda a sugestão de cada carga",
      ].map((benefit) => (
        <View style={row} key={benefit}>
          <Icon glyph={Check} tone="success" />
          <Text style={fill}>{benefit}</Text>
        </View>
      ))}
      {available.map((item) => (
        <Option
          key={item.identifier}
          selected={item.identifier === current?.identifier}
          title={item.packageType === "ANNUAL" ? "Anual" : "Mensal"}
          description={`${item.product.priceString} · cobrado por ${item.packageType === "ANNUAL" ? "ano" : "mês"}`}
          onPress={() => pick(item.identifier)}
        />
      ))}
      {!purchasesAvailable ? (
        <Card>
          <Text tone="muted">
            Compras disponíveis no app conectado à App Store ou ao Google Play.
          </Text>
        </Card>
      ) : offers.isFetching ? (
        <Text tone="muted" accessibilityLiveRegion="polite">
          Consultando preços na loja…
        </Text>
      ) : offers.isError ? (
        <Button
          label="Tentar carregar planos"
          variant="outline"
          onPress={() => {
            void offers.refetch();
          }}
        />
      ) : !available.length ? (
        <Text tone="muted">Nenhum plano disponível na loja.</Text>
      ) : null}
      {purchasesAvailable && status.data?.purchasesEnabled && (
        <>
          <Button
            label="Restaurar compras"
            variant="ghost"
            disabled={buy.isPending}
            onPress={() => perform({ type: "restore" })}
          />
          <Button
            label="Verificar assinatura"
            variant="ghost"
            disabled={buy.isPending}
            onPress={() => perform({ type: "sync" })}
          />
        </>
      )}
    </Screen>
  );
}
export function ActiveSubscription() {
  const status = useBillingStatus();
  const colors = useColors();
  const result = status.data;
  return (
    <Screen
      bodyStyle={{ justifyContent: "center", gap: 24 }}
      footer={<Button label="Voltar ao treino" onPress={close} />}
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
          <Display size={56}>{"Bem-vindo ao\nPremium."}</Display>
          <Text size={16}>Seu plano continua de onde parou.</Text>
          <Card>
            <View style={row}>
              <Text style={fill}>Plano</Text>
              <Text tone="muted">
                {result.productId?.includes("annual")
                  ? "Anual"
                  : result.productId?.includes("monthly")
                    ? "Mensal"
                    : "Premium"}
              </Text>
            </View>
            {result.expiresAt && (
              <View style={row}>
                <Text style={fill}>
                  {result.trial ? "Teste grátis até" : "Acesso até"}
                </Text>
                <Text tone="muted">
                  {new Date(result.expiresAt).toLocaleDateString("pt-BR")}
                </Text>
              </View>
            )}
            {result.billingIssue && (
              <Text tone="warning">
                Problema no pagamento. Atualize na loja.
              </Text>
            )}
            {result.manageUrl && (
              <ListLink
                title="Gerenciar assinatura"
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
          <Display>Assinatura</Display>
          <Text tone="muted">
            {status.isFetching
              ? "Verificando assinatura…"
              : "Nenhuma assinatura ativa confirmada."}
          </Text>
          <Button
            label="Ver planos"
            variant="outline"
            onPress={() => router.replace("/paywall")}
          />
        </>
      )}
    </Screen>
  );
}
