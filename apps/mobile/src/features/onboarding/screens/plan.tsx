import { kg } from "@rigor/domain";
import type { OnboardingInput } from "@rigor/shared-types";
import { router, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Circle, Mail } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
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
        (draft.preset === "home" ? "Em casa" : "Minha academia"),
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
              Não deu para montar seu plano. Confira a conexão. Suas respostas
              foram guardadas.
            </Text>
            <Button label="Tentar de novo" onPress={run} />
            <Button
              label="Revisar respostas"
              variant="ghost"
              onPress={() => router.replace("/saude")}
            />
          </>
        ) : undefined
      }
    >
      <Symbol width={56} />
      <Display size={52}>Montando seu plano</Display>
      <ProgressSegments step={4} total={6} />
      {[
        `${draft.days.length} dias por semana, ${draft.durationMin} min`,
        `${draft.equipment.length} equipamentos selecionados`,
        draft.injuries.length
          ? "Restrições de movimento consideradas"
          : "Sem restrições informadas",
        "Calculando as cargas iniciais",
        "Montando as 8 semanas",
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
        <Display>Seu plano</Display>
        <Text tone="muted">Nenhum plano montado ainda.</Text>
        <Button
          label="Montar meu plano"
          onPress={() => router.replace("/objetivo")}
        />
      </Screen>
    );
  return (
    <Screen
      footer={
        <>
          <Text tone="muted" size={12} style={{ textAlign: "center" }}>
            {backendEnabled
              ? "Salve seu histórico em uma conta."
              : "Prévia local · sem conta e sem cobrança"}
          </Text>
          <Button
            label="Salvar plano e começar"
            onPress={() => router.push("/conta")}
          />
        </>
      }
    >
      <Label>Seu plano está pronto</Label>
      <View>
        <Display size={48}>{program.name}</Display>
        <Display size={48} tone="accent">
          {program.weeks} semanas
        </Display>
      </View>
      <Text tone="muted">
        {program.days.length} dias por semana. Redução da intensidade na semana{" "}
        {program.deloadWeek}.
      </Text>
      <Button
        label="Por que esse plano? Veja os 6 estudos"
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
            Hoje · Treino {day.label}
          </Display>
          <Text size={12} tone="muted">
            {day.focus} · {day.durationMin} min
          </Text>
        </View>
        {day.exercises.length ? (
          day.exercises.map((item) => (
            <View style={{ ...row, minHeight: 38 }} key={item.exercise.id}>
              <Text size={13} style={fill}>
                {item.exercise.name}
              </Text>
              <Text size={12} tone="muted">
                {item.sets} × {item.reps} ·{" "}
                {item.loadKg ? `${kg(item.loadKg)} kg` : "peso do corpo"}
              </Text>
            </View>
          ))
        ) : (
          <Text tone="muted">
            Sem exercícios compatíveis com as restrições para este dia.
          </Text>
        )}
      </Card>
      {Boolean(profile?.injuries.length) && (
        <Card tone="iceSurface">
          <Text>
            Movimentos que você identificou como dolorosos foram excluídos. Se a
            dor persistir, procure um profissional.
          </Text>
        </Card>
      )}
    </Screen>
  );
}
const methodology = [
  [
    "volume",
    "Volume semanal",
    "Mais séries por músculo, até certo ponto, tendem a dar mais hipertrofia.",
    "Schoenfeld, Ogborn & Krieger · J Sports Sci, 2017",
    "10.1080/02640414.2016.1210197",
    "O plano organiza o volume da semana em séries de trabalho.",
  ],
  [
    "frequencia",
    "Frequência",
    "Distribuir o volume em mais dias evita treinos muito longos.",
    "Schoenfeld et al. · J Sports Sci, 2019",
    "10.1080/02640414.2018.1555906",
    "A divisão segue os dias que você tem disponíveis.",
  ],
  [
    "carga",
    "Carga e repetições",
    "Força pede carga alta; hipertrofia acontece numa faixa ampla.",
    "Schoenfeld et al. · J Strength Cond Res, 2017",
    "10.1519/JSC.0000000000002200",
    "As repetições são escolhidas em função do seu objetivo.",
  ],
  [
    "esforco",
    "Esforço (Fácil, Ideal, Difícil)",
    "Repetições na reserva ajudam a avaliar a série.",
    "Helms et al. · Strength Cond J, 2016",
    "10.1519/SSC.0000000000000218",
    "Após cada exercício, diga quantas repetições ainda conseguiria fazer.",
  ],
  [
    "falha",
    "Sem ir à falha toda série",
    "Ir até a falha não é requisito para ganho de massa.",
    "Refalo et al. · Sports Med, 2023",
    "10.1007/s40279-022-01784-y",
    "Começamos com margem para você ajustar a carga com controle.",
  ],
  [
    "proteina",
    "Proteína",
    "A ingestão de proteína influencia o ganho de massa magra.",
    "Morton et al. · Br J Sports Med, 2018",
    "10.1136/bjsports-2017-097608",
    "O estudo é uma referência geral, não uma prescrição individual.",
  ],
] as const;
export function Science() {
  return (
    <Screen
      header={<Header back={() => router.back()} />}
      footer={
        <Button
          label="Entendi, salvar plano"
          onPress={() => router.push("/conta")}
        />
      }
    >
      <Label tone="accent">Por que esse plano</Label>
      <Display>Ciência, não achismo</Display>
      <Text tone="muted">
        Veja as revisões e meta-análises por trás da metodologia.
      </Text>
      {methodology.map(([id, title, desc, citation], i) => (
        <View key={id} style={row}>
          <Display size={24} tone="accent">
            {i + 1}
          </Display>
          <View style={fill}>
            <ListLink
              title={title}
              subtitle={`${desc}\n${citation}`}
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
    <Screen header={<Header back={() => router.back()}>{item?.[1]}</Header>}>
      {item ? (
        <>
          <Label tone="accent">
            Princípio {methodology.indexOf(item) + 1} de 6
          </Label>
          <Display>{item[1]}</Display>
          <Card>
            <Label>O que o estudo encontrou</Label>
            <Text>{item[2]}</Text>
          </Card>
          <Card tone="iceSurface">
            <Label>Como a Rigor usa</Label>
            <Text>{item[5]}</Text>
          </Card>
          <Card>
            <Text size={13}>{item[3]}</Text>
            <Text size={12} tone="muted">
              DOI: {item[4]}
            </Text>
          </Card>
          <Button
            label="Ler o estudo"
            variant="outline"
            onPress={() => {
              Linking.openURL(`https://doi.org/${item[4]}`).catch(
                () => undefined,
              );
            }}
          />
        </>
      ) : (
        <Text>Estudo não encontrado.</Text>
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
  const continueAccount = async () => {
    const { recoverProgram } = await import("../api/remote");
    const program = await recoverProgram(
      login ? undefined : anonymousToken.current,
    );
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
  const native = async (provider: "apple" | "google") => {
    if (!supabase || pending) return;
    setPending(true);
    setError("");
    try {
      const existing = await supabase.auth.getSession();
      if (existing.data.session?.user.is_anonymous)
        anonymousToken.current = existing.data.session.access_token;
      if (await signInNative(provider)) await continueAccount();
    } catch {
      setError("Não deu para entrar. Confira a conexão e tente novamente.");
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
        setError("Confira o endereço de e-mail.");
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
      setError("Não deu para continuar. Confira seus dados ou tente de novo.");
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
      <Display size={48}>
        {login ? "Entre na Rigor" : "Salve seu plano"}
      </Display>
      <Text tone="muted">
        Seu histórico fica guardado e acompanha você em qualquer celular.
      </Text>
      <View style={fill} />
      {error ? (
        <Text tone="warning" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {backendEnabled ? (
        <>
          {apple && (
            <Button
              label="Continuar com Apple"
              variant="outline"
              disabled={pending}
              onPress={() => void native("apple")}
            />
          )}
          {googleAvailable && (
            <Button
              label="Continuar com Google"
              variant="outline"
              disabled={pending}
              onPress={() => void native("google")}
            />
          )}
          {!showEmail ? (
            <Button
              label="Continuar com e-mail"
              icon={Mail}
              variant="outline"
              disabled={pending}
              onPress={() => setShowEmail(true)}
            />
          ) : (
            <>
              <Field
                label="E-mail"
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
                  label="Código recebido"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  value={token}
                  onChangeText={setToken}
                />
              )}
              <Button
                label={sent ? "Confirmar código" : "Continuar com e-mail"}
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
                Ao continuar, você aceita os{" "}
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
                  Termos de uso
                </Text>{" "}
                e a{" "}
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
                  Política de privacidade
                </Text>
                .
              </Text>
            )}
        </>
      ) : (
        <Card tone="iceSurface">
          <Text>
            Login indisponível sem conectar o app ao Supabase e à API.
          </Text>
        </Card>
      )}
      {!backendEnabled && !login && (
        <Button
          label="Continuar na prévia local"
          onPress={() => {
            onboarding.setState({ preview: true });
            router.replace("/hoje");
          }}
        />
      )}
    </Screen>
  );
}
