import { exercises } from "@rigor/domain";
import {
  creatorPlans,
  programFromCreatorPlan,
} from "@rigor/domain/creator-plans";
import { contentText, exerciseName, format } from "@rigor/i18n";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "../../lib/api";
import { copy, locale } from "../../lib/i18n";
import { backendEnabled } from "../../lib/supabase";
import {
  Avatar,
  Button,
  Card,
  Display,
  fill,
  Header,
  Label,
  ListLink,
  Placeholder,
  row,
  Screen,
  Text,
} from "../../ui";
import { useBillingStatus } from "../billing";
import { onboarding } from "../onboarding";
import { workouts } from "../workout";

const t = copy.catalog;

export function CreatorPlanList() {
  return (
    <View style={{ ...row, flexWrap: "wrap", alignItems: "stretch" }}>
      {creatorPlans.map((plan) => (
        <Card key={plan.id} style={{ flexGrow: 1, flexBasis: 150 }}>
          <Placeholder label={contentText(locale, plan.tag)} height={110} />
          <Display size={24}>{contentText(locale, plan.title)}</Display>
          <Text size={13} tone="muted">
            {plan.creator.name} · {format(t.weeksShort, { count: plan.weeks })}
          </Text>
          <Button
            variant="ghost"
            label={t.viewPlan}
            onPress={() =>
              router.push({
                pathname: "/treinos/planos/[id]",
                params: { id: plan.id },
              })
            }
          />
        </Card>
      ))}
    </View>
  );
}

export function CreatorPlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = creatorPlans.find((item) => item.id === id);
  const profile = onboarding((state) => state.profile);
  const current = onboarding((state) => state.program);
  const active = workouts((state) => state.active?.session);
  const billing = useBillingStatus(Boolean(profile));
  const cache = useQueryClient();
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const busy = Boolean(active && !active.completedAt && !active.abandonedAt);
  const start = useMutation({
    mutationFn: async () => {
      if (!plan || !profile) throw new Error(t.buildProfile);
      if (!backendEnabled) {
        onboarding
          .getState()
          .finish(programFromCreatorPlan(plan, profile), profile);
        return;
      }
      const result = await api.v1.program["from-creator-plan"]({
        id: plan.id,
      }).post();
      if (result.status === 402) throw new Error("PREMIUM");
      if (result.error || !result.data || !("profile" in result.data))
        throw new Error(t.startFailed);
      onboarding.getState().finish(result.data, result.data.profile);
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["progress-overview"] });
      router.replace("/hoje");
    },
    onError: (error) => {
      if (error.message === "PREMIUM") router.push("/paywall");
    },
  });
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/treinos/planos");
  if (!plan)
    return (
      <Screen header={<Header back={back} />}>
        <Text tone="muted">{t.planNotFound}</Text>
      </Screen>
    );
  const premium = !backendEnabled || Boolean(billing.data?.premium);
  const selected = current?.creatorPlanId === plan.id;
  const first = plan.days[0];
  return (
    <Screen
      header={<Header back={back} />}
      footer={
        <>
          {start.isError && start.error.message !== "PREMIUM" && (
            <Text tone="warning" accessibilityRole="alert">
              {start.error.message}
            </Text>
          )}
          {busy && <Text tone="muted">{t.finishFirst}</Text>}
          <Button
            label={
              selected
                ? t.inUse
                : !premium
                  ? t.startPremium
                  : confirm
                    ? t.confirmSwitch
                    : t.start
            }
            disabled={selected || busy || start.isPending || !profile}
            onPress={() => {
              if (!premium) router.push("/paywall");
              else if (!confirm) setConfirm(true);
              else start.mutate();
            }}
          />
          <Button
            variant="outline"
            label={preview ? t.hidePreview : t.showPreview}
            onPress={() => setPreview((value) => !value)}
          />
        </>
      }
    >
      <Placeholder label={t.introVideo} height={180} />
      <View style={row}>
        <Avatar name={plan.creator.name} />
        <View style={fill}>
          <Text weight="semibold">{plan.creator.name}</Text>
          <Text size={13} tone="muted">
            {format(t.sampleCharacter, {
              role: contentText(locale, plan.creator.role),
            })}
          </Text>
        </View>
      </View>
      <Display>{contentText(locale, plan.title)}</Display>
      <View style={{ ...row, alignItems: "stretch" }}>
        {[
          [t.duration, format(t.weeksShort, { count: plan.weeks })],
          [t.days, `${plan.daysPerWeek}×`],
          [t.session, `${plan.sessionMin} min`],
        ].map(([label, value]) => (
          <Card key={label} style={fill}>
            <Text size={12} tone="muted">
              {label}
            </Text>
            <Display size={26}>{value}</Display>
          </Card>
        ))}
      </View>
      {plan.phases.map((phase, index) => (
        <View key={phase.title} style={row}>
          <Display size={30} tone={index === 0 ? "accent" : "muted"}>
            {index + 1}
          </Display>
          <View style={fill}>
            <Text weight="semibold">
              {format(t.phase, {
                title: contentText(locale, phase.title),
                from: phase.weekFrom,
                to: phase.weekTo,
              })}
            </Text>
            <Text tone="muted" size={13}>
              {contentText(locale, phase.description)}
            </Text>
          </View>
        </View>
      ))}
      {preview && first && (
        <Card>
          <Label>
            {contentText(locale, first.title)} ·{" "}
            {contentText(locale, first.focus)}
          </Label>
          {first.slots.map((slot) => (
            <ListLink
              key={slot.exerciseId}
              title={nameOf(slot.exerciseId)}
              subtitle={`${slot.sets} × ${slot.reps}`}
              onPress={() =>
                router.push(`/treinos/exercicio/${slot.exerciseId}`)
              }
            />
          ))}
          <Text size={12} tone="muted">
            {t.adapts}
          </Text>
        </Card>
      )}
      {confirm && !selected && <Text tone="muted">{t.replaces}</Text>}
      {!backendEnabled && (
        <Text size={12} tone="muted">
          {t.localPreview}
        </Text>
      )}
    </Screen>
  );
}
const nameOf = (id: string) => {
  const exercise = exercises.find((item) => item.id === id);
  return exercise ? exerciseName(locale, exercise) : id;
};
