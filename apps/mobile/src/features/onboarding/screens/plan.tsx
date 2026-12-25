import { kg } from "@rigor/domain";
import { methodology } from "@rigor/domain/methodology";
import { nutritionTargets } from "@rigor/domain/nutrition";
import { contentText, exerciseName, format, planName } from "@rigor/i18n";
import { useQueryClient } from "@tanstack/react-query";
import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from "expo-apple-authentication";
import { router, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Circle, Mail } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Linking,
  Pressable,
  View,
} from "react-native";
import { track } from "../../../lib/analytics";
import { copy, locale } from "../../../lib/i18n";
import { failureCode, reportFailure } from "../../../lib/sentry";
import { backendEnabled, supabase } from "../../../lib/supabase";
import {
  Button,
  Card,
  Display,
  Field,
  fill,
  Header,
  Icon,
  Label,
  ListLink,
  Loading,
  Option,
  row,
  Screen,
  Symbol,
  Text,
  useColors,
} from "../../../ui";
import {
  billingKey,
  confirmSubscription,
  purchaseBeforeAccount,
  useOfferings,
} from "../../billing";
import { purchasesAvailable } from "../../billing/purchases";
import { nutritionLocal } from "../../nutrition";
import { nutritionNumber } from "../../nutrition/presentation";
import { BlockCard } from "../../workout/screens/blocks";
import { useGenerateProgram } from "../api";
import { appleAvailable, googleAvailable, signInNative } from "../providers";
import { draftProfile, onboarding, steps } from "../store";
import { dayNames } from "./wizard";

const t = copy.plan;
const a = copy.account;
const sub = copy.subscribe;
const b = copy.billing;

const stepMs = 700;
export function Generating() {
  const [error, setError] = useState(false);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<"pending" | "ok">("pending");
  const started = useRef(false);
  const progress = useRef(new Animated.Value(0)).current;
  const colors = useColors();
  const { mutate } = useGenerateProgram();
  const draft = onboarding((s) => s.draft);
  const items = [
    format(t.stepDays, {
      days: draft.days.length,
      minutes: draft.durationMin,
    }),
    format(t.stepEquipment, { count: draft.equipment.length }),
    t.stepLoads,
    ...(draft.diet?.consent ? [t.stepDiet] : []),
    t.stepWeeks,
  ];
  const run = () => {
    const current = onboarding.getState().draft;
    const base = draftProfile(current);
    if (!base) {
      router.replace("/objetivo");
      return;
    }
    const profile = {
      ...base,
      injuries: [],
      gymName:
        current.gymName.trim() ||
        (current.preset === "home" ? t.homeGym : t.defaultGym),
    };
    setError(false);
    setResult("pending");
    mutate(
      { profile },
      {
        onSuccess: (program) => {
          const diet = current.diet?.consent ? current.diet : undefined;
          onboarding.getState().finish(program, profile);
          if (diet) {
            if (backendEnabled) onboarding.setState({ pendingDiet: diet });
            else {
              const { consent: _consent, ...preferences } = diet;
              nutritionLocal.setState({ profile: preferences });
            }
          }
          setResult("ok");
        },
        onError: () => setError(true),
      },
    );
  };
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      run();
    }
  });
  // Each step is checked in turn; the last one waits for the plan itself.
  useEffect(() => {
    if (error) return;
    const last = items.length - 1;
    if (done < last || (done === last && result === "ok")) {
      const timer = setTimeout(() => setDone((n) => n + 1), stepMs);
      return () => clearTimeout(timer);
    }
    if (done > last) {
      const timer = setTimeout(() => router.replace("/plano"), 450);
      return () => clearTimeout(timer);
    }
  }, [done, result, error, items.length]);
  useEffect(() => {
    Animated.timing(progress, {
      toValue: Math.min(1, done / items.length),
      duration: stepMs - 100,
      useNativeDriver: false,
    }).start();
  }, [done, items.length, progress]);
  return (
    <Screen
      bodyStyle={{ paddingTop: 56, gap: 25 }}
      footer={
        error ? (
          <>
            <Text tone="warning" accessibilityRole="alert">
              {t.generateFailed}
            </Text>
            <Button label={copy.retry} onPress={run} />
            <Button
              label={t.reviewAnswers}
              variant="ghost"
              onPress={() => router.replace(`/${steps[0]}`)}
            />
          </>
        ) : undefined
      }
    >
      <Symbol width={56} />
      <Display size={52}>
        {done > items.length - 1 ? t.stepReady : t.building}
      </Display>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: items.length, now: done }}
        style={{
          height: 6,
          borderRadius: 6,
          backgroundColor: colors.border,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: 6,
            borderRadius: 6,
            backgroundColor: colors.primary,
            width: progress.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          }}
        />
      </View>
      {items.map((text, i) => (
        <View style={row} key={text}>
          {i < done ? (
            <Icon glyph={CheckCircle2} tone="success" />
          ) : i === done && !error ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon glyph={Circle} tone="muted" />
          )}
          <Text tone={i <= done ? "text" : "muted"}>{text}</Text>
        </View>
      ))}
    </Screen>
  );
}
export function ReadyPlan() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const diet = onboarding((s) => s.pendingDiet ?? s.draft.diet ?? undefined);
  const [weekday, setWeekday] = useState<number>();
  const first = program?.days[0];
  const day = program?.days.find((item) => item.weekday === weekday) ?? first;
  if (!program || !day || !first)
    return (
      <Screen>
        <Display>{t.yourPlan}</Display>
        <Text tone="muted">{t.noPlan}</Text>
        <Button
          label={t.buildPlan}
          onPress={() => router.replace("/objetivo")}
        />
      </Screen>
    );
  const targets =
    diet?.consent && profile ? nutritionTargets(profile, diet) : null;
  const start = () => {
    if (backendEnabled) router.push("/assinar");
    else {
      onboarding.setState({ preview: true });
      router.replace("/hoje");
    }
  };
  return (
    <Screen
      footer={
        <>
          {!backendEnabled && (
            <Text tone="muted" size={12} style={{ textAlign: "center" }}>
              {t.localPreview}
            </Text>
          )}
          <Button label={t.start} onPress={start} />
        </>
      }
    >
      <Label>{t.ready}</Label>
      <View>
        <Display size={48}>{planName(locale, program.name)}</Display>
        <Display size={48} tone="accent">
          {format(t.weeks, { count: program.weeks })}
        </Display>
      </View>
      <Text tone="muted">
        {format(t.summary, {
          days: program.days.length,
          week: program.deloadWeek,
        })}{" "}
        <Text
          size={13}
          tone="accent"
          accessibilityRole="link"
          onPress={() => router.push("/ciencia")}
        >
          {t.whyPlan}
        </Text>
      </Text>
      <View style={{ ...row, justifyContent: "space-between", gap: 5 }}>
        {dayNames.map((name, i) => {
          const scheduled = program.days.find((item) => item.weekday === i + 1);
          const selected = scheduled === day;
          return (
            <Pressable
              key={name}
              disabled={!scheduled}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: !scheduled }}
              accessibilityLabel={
                scheduled
                  ? format(t.dayWorkout, { day: name, label: scheduled.label })
                  : name
              }
              onPress={() => setWeekday(i + 1)}
              style={{ flex: 1, alignItems: "center", gap: 2 }}
            >
              <Label tone={selected ? "accent" : "muted"}>{name[0]}</Label>
              <Card
                tone={selected ? "dangerSurface" : "raised"}
                style={{
                  padding: 6,
                  width: "100%",
                  minHeight: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Display size={22} tone={scheduled ? "text" : "muted"}>
                  {scheduled?.label ?? "–"}
                </Display>
              </Card>
            </Pressable>
          );
        })}
      </View>
      <Card>
        <View style={row}>
          <Display size={25} style={fill}>
            {day === first
              ? format(t.today, { label: day.label })
              : format(t.dayWorkout, {
                  day: dayNames[day.weekday - 1] ?? "",
                  label: day.label,
                })}
          </Display>
          <Text size={12} tone="muted">
            {contentText(locale, day.focus)} · {day.durationMin} min
          </Text>
        </View>
        {day.exercises.length ? (
          day.exercises.map((item) => (
            <View style={{ ...row, minHeight: 38 }} key={item.exercise.id}>
              <Text size={13} style={fill}>
                {exerciseName(locale, item.exercise)}
              </Text>
              <Text size={12} tone="muted">
                {item.sets} × {item.reps} ·{" "}
                {item.loadKg ? `${kg(item.loadKg)} kg` : t.bodyweight}
              </Text>
            </View>
          ))
        ) : day.blocks?.length ? null : (
          <Text tone="muted">{t.noExercises}</Text>
        )}
      </Card>
      {day.blocks?.map((block) => (
        <BlockCard key={block.id} block={block} />
      ))}
      {targets && diet && (
        <Card tone="iceSurface">
          <Label tone="ice">{t.dietTitle}</Label>
          <Display size={30} tone="ice">
            {nutritionNumber(targets.training.kcal)} kcal
          </Display>
          <Text size={13}>
            {format(t.dietTargets, {
              protein: nutritionNumber(targets.training.protein),
            })}
          </Text>
          <Text size={12} tone="muted">
            {format(t.dietMode, { mode: copy.foodSetup.modes[diet.mode] })}
          </Text>
        </Card>
      )}
    </Screen>
  );
}
export function Subscribe() {
  const offers = useOfferings();
  const [selected, pick] = useState<string>();
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState("");
  const available = offers.data ?? [];
  useEffect(() => track("paywall_viewed", { source: "onboarding" }), []);
  const current =
    available.find((item) => item.identifier === selected) ??
    available.find((item) => item.packageType === "ANNUAL") ??
    available[0];
  const free = () => {
    onboarding.setState({ preview: true });
    router.replace("/hoje");
  };
  return (
    <Screen
      header={<Header back={() => router.back()} />}
      footer={
        <>
          {buyError ? (
            <Text tone="warning" accessibilityRole="alert">
              {buyError}
            </Text>
          ) : null}
          <Button
            label={buying ? sub.purchasing : sub.cta}
            disabled={!purchasesAvailable || !current || buying}
            onPress={async () => {
              if (!current) return;
              setBuying(true);
              setBuyError("");
              try {
                if (await purchaseBeforeAccount(current.identifier)) {
                  onboarding.setState({ pendingSubscription: true });
                  router.replace("/conta");
                }
              } catch (cause) {
                setBuyError(
                  `${sub.purchaseFailed} (${reportFailure("purchase_onboarding", cause)})`,
                );
              } finally {
                setBuying(false);
              }
            }}
          />
          <Button label={sub.free} variant="ghost" onPress={free} />
        </>
      }
    >
      <Label tone="accent">{sub.label}</Label>
      <Display size={44}>{sub.headline}</Display>
      {sub.benefits.map((benefit) => (
        <View style={row} key={benefit}>
          <Icon glyph={CheckCircle2} tone="success" />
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
        <Loading label={b.loadingPrices} />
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
      <Text size={12} tone="muted">
        {sub.account}
      </Text>
      <Text size={12} tone="muted">
        {b.renewal}
      </Text>
      <View style={{ ...row, justifyContent: "center", flexWrap: "wrap" }}>
        {(
          [
            [b.terms, process.env.EXPO_PUBLIC_TERMS_URL],
            [b.privacy, process.env.EXPO_PUBLIC_PRIVACY_URL],
          ] as const
        ).map(([label, url]) =>
          url ? (
            <Text
              key={label}
              size={12}
              tone="accent"
              accessibilityRole="link"
              onPress={() => void Linking.openURL(url).catch(() => undefined)}
            >
              {label}
            </Text>
          ) : null,
        )}
      </View>
    </Screen>
  );
}
export function Science() {
  return (
    <Screen
      header={<Header back={() => router.back()} />}
      footer={<Button label={t.understood} onPress={() => router.back()} />}
    >
      <Label tone="accent">{t.whyLabel}</Label>
      <Display>{t.science}</Display>
      <Text tone="muted">{t.scienceIntro}</Text>
      {methodology.map(([id, title, desc, citation], i) => (
        <View key={id} style={row}>
          <Display size={24} tone="accent">
            {i + 1}
          </Display>
          <View style={fill}>
            <ListLink
              title={contentText(locale, title)}
              subtitle={`${contentText(locale, desc)}\n${citation}`}
              onPress={() =>
                router.push({
                  pathname: "/ciencia/[principio]",
                  params: { principio: id },
                })
              }
            />
          </View>
        </View>
      ))}
    </Screen>
  );
}
export function Principle() {
  const { principio } = useLocalSearchParams<{ principio: string }>();
  const item = methodology.find(([id]) => id === principio);
  return (
    <Screen
      header={
        <Header back={() => router.back()}>
          {item ? contentText(locale, item[1]) : null}
        </Header>
      }
    >
      {item ? (
        <>
          <Label tone="accent">
            {format(t.principle, { index: methodology.indexOf(item) + 1 })}
          </Label>
          <Display>{contentText(locale, item[1])}</Display>
          <Card>
            <Label>{t.found}</Label>
            <Text>{contentText(locale, item[2])}</Text>
          </Card>
          <Card tone="iceSurface">
            <Label>{t.howUsed}</Label>
            <Text>{contentText(locale, item[5])}</Text>
          </Card>
          <Card>
            <Text size={13}>{item[3]}</Text>
            <Text size={12} tone="muted">
              DOI: {item[4]}
            </Text>
          </Card>
          <Button
            label={t.readStudy}
            variant="outline"
            onPress={() => {
              Linking.openURL(`https://doi.org/${item[4]}`).catch(
                () => undefined,
              );
            }}
          />
        </>
      ) : (
        <Text>{t.studyMissing}</Text>
      )}
    </Screen>
  );
}

export function Account({ login = false }: { login?: boolean }) {
  // Paid in onboarding: the account is created now and receives the purchase.
  const subscribing = onboarding(
    (s) => !login && Boolean(s.pendingSubscription),
  );
  const cache = useQueryClient();
  const [purchaseFailed, setPurchaseFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const anonymousToken = useRef<string | undefined>(undefined);
  const [conflict, setConflict] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    let active = true;
    if (backendEnabled)
      void appleAvailable().then((available) => {
        if (active) setApple(available);
      });
    return () => {
      active = false;
    };
  }, []);
  const confirm = async () => {
    setPurchaseFailed(false);
    try {
      const result = await confirmSubscription();
      // Seed the status so the next screen doesn't flash "no subscription".
      cache.setQueryData(billingKey, result);
      onboarding.setState({ pendingSubscription: undefined });
      if (result.premium)
        router.replace({
          pathname: "/assinatura-ativa",
          params: { inicio: "1" },
        });
      else router.replace("/hoje");
    } catch (cause) {
      reportFailure("subscribe_after_signup", cause);
      setPurchaseFailed(true);
    }
  };
  const continueAccount = async (strategy?: "keep_existing" | "use_new") => {
    const { ClaimConflict, recoverProgram } = await import("../api/remote");
    let program: Awaited<ReturnType<typeof recoverProgram>>;
    try {
      program = await recoverProgram(
        login ? undefined : anonymousToken.current,
        strategy,
      );
    } catch (error) {
      if (error instanceof ClaimConflict) {
        setConflict(true);
        return;
      }
      throw error;
    }
    setConflict(false);
    if (!login)
      track("account_created", { claimed: Boolean(anonymousToken.current) });
    anonymousToken.current = undefined;
    if (program) {
      onboarding.setState({ program, profile: program.profile, preview: true });
      const { savePendingDiet } = await import("../api/remote");
      await savePendingDiet().catch((cause) =>
        reportFailure("save_diet", cause),
      );
      if (subscribing) {
        await confirm();
        return;
      }
      router.replace("/hoje");
    } else {
      onboarding.setState({
        started: true,
        preview: false,
        program: undefined,
        profile: undefined,
        step: 0,
      });
      router.replace("/objetivo");
    }
  };
  const resolve = async (strategy: "keep_existing" | "use_new") => {
    setPending(true);
    setError("");
    try {
      await continueAccount(strategy);
    } catch (err) {
      setError(err instanceof Error ? err.message : a.continueFailed);
    } finally {
      setPending(false);
    }
  };
  const native = async (provider: "apple" | "google") => {
    if (!supabase || pending) return;
    setPending(true);
    setError("");
    try {
      const existing = await supabase.auth.getSession();
      if (existing.data.session?.user.is_anonymous)
        anonymousToken.current = existing.data.session.access_token;
      if (await signInNative(provider)) await continueAccount();
    } catch (cause) {
      setError(
        `${a.signInFailed} (${reportFailure(`sign_in_${provider}`, cause)})`,
      );
    } finally {
      setPending(false);
    }
  };
  const send = async () => {
    if (!supabase) return;
    setError("");
    setPending(true);
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError(a.checkEmail);
        return;
      }
      if (sent) {
        const existing = await supabase.auth.getSession();
        if (existing.data.session?.user.is_anonymous)
          anonymousToken.current = existing.data.session.access_token;
        if (
          !existing.data.session ||
          existing.data.session.user.is_anonymous ||
          existing.data.session.user.email !== email.trim()
        ) {
          const result = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: token.trim(),
            type: "email",
          });
          if (result.error) throw result.error;
        }
        await continueAccount();
      } else {
        const result = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: !login },
        });
        if (result.error) throw result.error;
        setSent(true);
      }
    } catch {
      setError(a.checkData);
    } finally {
      setPending(false);
    }
  };
  return (
    <Screen
      header={subscribing ? undefined : <Header back={() => router.back()} />}
      bodyStyle={{ paddingTop: 28 }}
    >
      <Symbol width={50} />
      <Display size={48}>
        {login ? a.loginTitle : subscribing ? sub.accountTitle : a.saveTitle}
      </Display>
      <Text tone="muted">{subscribing ? sub.accountIntro : a.intro}</Text>
      <View style={fill} />
      {purchaseFailed && (
        <Card>
          <Text>{sub.failed}</Text>
          <Button label={copy.retry} onPress={() => void confirm()} />
          <Button
            label={copy.continue}
            variant="ghost"
            onPress={() => {
              onboarding.setState({ pendingSubscription: undefined });
              router.replace("/hoje");
            }}
          />
        </Card>
      )}
      {conflict && (
        <Card>
          <Text weight="semibold">{a.conflictTitle}</Text>
          <Text tone="muted">{a.conflictBody}</Text>
          <Button
            label={a.keepOld}
            disabled={pending}
            onPress={() => void resolve("keep_existing")}
          />
          <Button
            label={a.useNew}
            variant="outline"
            disabled={pending}
            onPress={() => void resolve("use_new")}
          />
        </Card>
      )}
      {error ? (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {backendEnabled ? (
        <>
          {apple && (
            // Native Sign in with Apple button: one tap with Face ID, no typing.
            <AppleAuthenticationButton
              buttonType={AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={12}
              style={{
                height: 56,
                width: "100%",
                opacity: pending ? 0.5 : 1,
              }}
              onPress={() => {
                if (!pending) void native("apple");
              }}
            />
          )}
          {googleAvailable && (
            <Button
              label={a.google}
              variant="outline"
              disabled={pending}
              onPress={() => void native("google")}
            />
          )}
          {!showEmail ? (
            <Button
              label={a.email}
              icon={Mail}
              variant={apple || googleAvailable ? "ghost" : "outline"}
              disabled={pending}
              onPress={() => setShowEmail(true)}
            />
          ) : (
            <>
              <Field
                label={a.emailLabel}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  setSent(false);
                }}
              />
              {sent && (
                <Field
                  label={a.code}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  value={token}
                  onChangeText={setToken}
                />
              )}
              <Button
                label={sent ? a.confirmCode : a.email}
                icon={Mail}
                disabled={pending}
                onPress={() => {
                  void send();
                }}
              />
            </>
          )}
          {process.env.EXPO_PUBLIC_TERMS_URL &&
            process.env.EXPO_PUBLIC_PRIVACY_URL && (
              <Text style={{ textAlign: "center" }} size={12} tone="muted">
                {a.acceptPrefix}
                <Text
                  tone="accent"
                  size={12}
                  accessibilityRole="link"
                  onPress={() =>
                    void Linking.openURL(
                      process.env.EXPO_PUBLIC_TERMS_URL ?? "",
                    ).catch(() => undefined)
                  }
                >
                  {a.terms}
                </Text>
                {a.and}
                <Text
                  tone="accent"
                  size={12}
                  accessibilityRole="link"
                  onPress={() =>
                    void Linking.openURL(
                      process.env.EXPO_PUBLIC_PRIVACY_URL ?? "",
                    ).catch(() => undefined)
                  }
                >
                  {a.privacy}
                </Text>
                .
              </Text>
            )}
        </>
      ) : (
        <Card tone="iceSurface">
          <Text>{a.unavailable}</Text>
        </Card>
      )}
      {!backendEnabled && !login && (
        <Button
          label={a.localPreview}
          onPress={() => {
            onboarding.setState({ preview: true });
            router.replace("/hoje");
          }}
        />
      )}
    </Screen>
  );
}
