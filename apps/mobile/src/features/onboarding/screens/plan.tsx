import { kg } from "@rigor/domain";
import { methodology } from "@rigor/domain/methodology";
import { contentText, exerciseName, format, planName } from "@rigor/i18n";
import type { OnboardingInput } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Circle, Mail } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { track } from "../../../lib/analytics";
import { copy, locale } from "../../../lib/i18n";
import { reportFailure } from "../../../lib/sentry";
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
  ProgressSegments,
  row,
  Screen,
  Symbol,
  Text,
} from "../../../ui";
import { useGenerateProgram } from "../api";
import { appleAvailable, googleAvailable, signInNative } from "../providers";
import { decimal, onboarding } from "../store";
import { dayNames } from "./wizard";

const t = copy.plan;
const a = copy.account;

export function Generating() {
  const [error, setError] = useState(false);
  const started = useRef(false);
  const { mutate } = useGenerateProgram();
  const run = () => {
    const draft = onboarding.getState().draft;
    const {
      goal,
      experience,
      sex,
      daysPerWeek: _daysPerWeek,
      healthConsent,
      ...rest
    } = draft;
    if (!goal || !experience || !sex) {
      router.replace("/objetivo");
      return;
    }
    const profile: OnboardingInput = {
      ...rest,
      goal,
      experience,
      sex,
      age: decimal(draft.age),
      heightCm: decimal(draft.heightCm),
      weightKg: decimal(draft.weightKg),
      gymName:
        draft.gymName.trim() ||
        (draft.preset === "home" ? t.homeGym : t.defaultGym),
    };
    setError(false);
    mutate(
      { profile, consent: healthConsent ? "v1" : undefined },
      {
        onSuccess: (program) => {
          onboarding.getState().finish(program, profile);
          router.replace("/plano");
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
  const draft = onboarding((s) => s.draft);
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
              onPress={() => router.replace("/saude")}
            />
          </>
        ) : undefined
      }
    >
      <Symbol width={56} />
      <Display size={52}>{t.building}</Display>
      <ProgressSegments step={4} total={6} />
      {[
        format(t.stepDays, {
          days: draft.days.length,
          minutes: draft.durationMin,
        }),
        format(t.stepEquipment, { count: draft.equipment.length }),
        draft.injuries.length ? t.stepInjuries : t.stepNoInjuries,
        t.stepLoads,
        t.stepWeeks,
      ].map((text, i) => (
        <View style={row} key={text}>
          <Icon
            glyph={i < 3 ? CheckCircle2 : Circle}
            tone={i < 3 ? "success" : "muted"}
          />
          <Text tone={i < 3 ? "text" : "muted"}>{text}</Text>
        </View>
      ))}
    </Screen>
  );
}
export function ReadyPlan() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const day = program?.days[0];
  if (!program || !day)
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
  return (
    <Screen
      footer={
        <>
          <Text tone="muted" size={12} style={{ textAlign: "center" }}>
            {backendEnabled ? t.saveHistory : t.localPreview}
          </Text>
          <Button label={t.savePlan} onPress={() => router.push("/conta")} />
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
        })}
      </Text>
      <Button
        label={t.whyPlan}
        variant="ghost"
        onPress={() => router.push("/ciencia")}
      />
      <View style={{ ...row, justifyContent: "space-between", gap: 5 }}>
        {dayNames.map((name, i) => {
          const scheduled = program.days.find((item) => item.weekday === i + 1);
          return (
            <View key={name} style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <Label>{name[0]}</Label>
              <Card
                tone={scheduled === day ? "dangerSurface" : "raised"}
                style={{ padding: 6, width: "100%", alignItems: "center" }}
              >
                <Display size={22}>{scheduled?.label ?? "–"}</Display>
              </Card>
            </View>
          );
        })}
      </View>
      <Card>
        <View style={row}>
          <Display size={25} style={fill}>
            {format(t.today, { label: day.label })}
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
        ) : (
          <Text tone="muted">{t.noExercises}</Text>
        )}
      </Card>
      {Boolean(profile?.injuries.length) && (
        <Card tone="iceSurface">
          <Text>{t.injuriesExcluded}</Text>
        </Card>
      )}
    </Screen>
  );
}
export function Science() {
  return (
    <Screen
      header={<Header back={() => router.back()} />}
      footer={
        <Button label={t.understood} onPress={() => router.push("/conta")} />
      }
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
      header={<Header back={() => router.back()} />}
      bodyStyle={{ paddingTop: 28 }}
    >
      <Symbol width={50} />
      <Display size={48}>{login ? a.loginTitle : a.saveTitle}</Display>
      <Text tone="muted">{a.intro}</Text>
      <View style={fill} />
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
            <Button
              label={a.apple}
              variant="outline"
              disabled={pending}
              onPress={() => void native("apple")}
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
              variant="outline"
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
