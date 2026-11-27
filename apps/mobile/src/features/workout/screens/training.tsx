import {
  availableSwaps,
  kg,
  plates,
  sessionVolume,
  warmupSets,
} from "@rigor/domain";
import { injuryInterval } from "@rigor/domain/injury";
import { prescribeDay } from "@rigor/domain/progression";
import { recordMetrics, sessionRecords } from "@rigor/domain/records";
import type { Effort, Prescription } from "@rigor/shared-types";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import {
  Dumbbell,
  Flame,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  Icon,
  Label,
  ListLink,
  NumberWithUnit,
  Option,
  ProgressSegments,
  Ring,
  row,
  Screen,
  Symbol,
  Text,
} from "../../../ui";
import { useBillingStatus } from "../../billing";
import { QuotaWarning } from "../../billing/screens/paywall";
import { decimal, onboarding } from "../../onboarding";
import { useStartWorkout } from "../api";
import { useWorkoutSummary } from "../api/summary";
import { adjusted, command, nextExercise, workouts } from "../store";

export function Today() {
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const active = workouts((s) => s.active);
  const history = workouts((s) => s.history);
  const duration = workouts((s) => s.duration);
  const syncError = workouts((s) => s.syncError);
  const start = useStartWorkout();
  const billing = useBillingStatus(!!profile);
  const quota =
    billing.data?.quotaEnforced && !billing.data.premium
      ? billing.data.freeQuota
      : undefined;
  const base = program?.days[history.length % program.days.length];
  const week = program
    ? Math.floor(history.length / program.days.length) + 1
    : 1;
  const raw =
    base &&
    prescribeDay(
      base,
      history,
      profile?.plates ?? [],
      week === program?.deloadWeek,
    );
  const day = raw && adjusted(raw, duration, profile?.plates);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const resume =
    active && !active.session.completedAt && !active.session.abandonedAt;
  const action = () => {
    if (resume) return router.push(`/treino/${active.session.id}`);
    if (quota?.remaining === 0) return router.push("/paywall");
    if (raw && profile)
      start.mutate(
        { day: raw, profile, duration },
        {
          onSuccess: (session) => router.push(`/treino/${session.id}`),
          onError: (error) => {
            if (error.message === "BILLING_FREE_QUOTA_EXCEEDED") {
              void billing.refetch();
              router.push("/paywall");
            }
          },
        },
      );
  };
  return (
    <Screen
      tab
      footer={
        day ? (
          <Button
            label={
              resume
                ? "Voltar ao treino"
                : start.isPending
                  ? "Preparando treino…"
                  : "Começar treino"
            }
            disabled={
              start.isPending ||
              (!resume &&
                (!day.exercises.length || Boolean(active?.queue.length)))
            }
            onPress={action}
          />
        ) : undefined
      }
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Symbol />
        <Card tone="raised" style={row}>
          <Icon glyph={Flame} tone="accent" size={16} />
          <Text size={12}>{history.length} treinos concluídos</Text>
        </Card>
      </View>
      {resume && (
        <Button
          label={
            confirmAbandon ? "Confirmar abandono do treino" : "Abandonar treino"
          }
          variant="ghost"
          onPress={() => {
            if (confirmAbandon) {
              command({ type: "abandon" });
              setConfirmAbandon(false);
            } else setConfirmAbandon(true);
          }}
        />
      )}
      {quota && quota.remaining <= 1 && !resume && (
        <QuotaWarning quota={quota} />
      )}
      <Label>
        {new Date().toLocaleDateString("pt-BR", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })}
        {program &&
          ` · Semana ${Math.min(program.weeks, Math.floor(history.length / program.days.length) + 1)} de ${program.weeks}`}
      </Label>
      <Display>
        {day ? `Treino ${day.label} · ${day.focus}` : "Seu treino de hoje"}
      </Display>
      {!day ? (
        <>
          <Card>
            <Text tone="muted">
              Seu plano aparece aqui depois de montar o treino.
            </Text>
          </Card>
          <Button
            label="Montar meu plano"
            onPress={() => router.replace("/bem-vindo")}
          />
        </>
      ) : (
        <>
          <Card style={row}>
            <Ring size={42} progress={0} />
            <View style={fill}>
              <Text weight="semibold">Prontidão · sem dados</Text>
              <Text tone="muted" size={12}>
                Nenhum dado de saúde conectado.
              </Text>
            </View>
          </Card>
          <Card>
            <View style={{ ...row, justifyContent: "space-between" }}>
              <Text size={12} tone="muted">
                {day.exercises.length} exercícios ·{" "}
                {day.exercises.reduce((sum, item) => sum + item.sets, 0)} séries
              </Text>
              <Button
                variant="ghost"
                label={`${day.durationMin} min · Ajustar`}
                icon={SlidersHorizontal}
                onPress={() => router.push("/ajustar-treino")}
              />
            </View>
            {day.exercises.map((item) => (
              <ListLink
                key={item.exercise.id}
                title={item.exercise.name}
                subtitle={`${item.sets} × ${item.reps} · ${item.loadKg ? `${kg(item.loadKg)} kg` : "peso do corpo"}`}
                onPress={() =>
                  router.push({
                    pathname: "/porque-carga",
                    params: { exerciseId: item.exercise.id },
                  })
                }
              />
            ))}
          </Card>
          <Card tone="iceSurface" style={row}>
            <Icon glyph={Sparkles} tone="ice" />
            <Text size={13} style={fill}>
              Registre todas as séries e diga como foi o esforço. A Rigor usa
              seu histórico para acompanhar a carga.
            </Text>
          </Card>
        </>
      )}
      {!resume &&
        profile?.injuries
          .filter(
            (item) =>
              !item.lastCheckInAt ||
              Date.now() - Date.parse(item.lastCheckInAt) >= injuryInterval,
          )
          .map((item) => (
            <ListLink
              key={item.region}
              title={`Check-in · ${item.region}`}
              subtitle="Atualize a adaptação do seu treino"
              onPress={() =>
                router.push({
                  pathname: "/check-in-lesao",
                  params: { id: item.region },
                })
              }
            />
          ))}
      {syncError && <Text tone="warning">{syncError}</Text>}
      <Card>
        <ListLink
          title="Alimentação"
          subtitle="Metas e refeições de hoje"
          onPress={() => router.push("/hoje/alimentacao")}
        />
      </Card>
      {start.error && start.error.message !== "BILLING_FREE_QUOTA_EXCEEDED" && (
        <Text tone="warning" accessibilityRole="alert">
          Não deu para iniciar. Confira a conexão e se há um treino para
          sincronizar.
        </Text>
      )}
    </Screen>
  );
}
export function Adjust() {
  const current = workouts((s) => s.duration);
  const history = workouts((s) => s.history);
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const [minutes, set] = useState(current ?? profile?.durationMin ?? 60);
  const base = program?.days[history.length % program.days.length];
  const week = program
    ? Math.floor(history.length / program.days.length) + 1
    : 1;
  const day =
    base &&
    prescribeDay(
      base,
      history,
      profile?.plates ?? [],
      week === program?.deloadWeek,
    );
  const preview = day && adjusted(day, minutes, profile?.plates);
  return (
    <Screen
      header={<Header back={() => router.back()}>Ajustar treino</Header>}
      footer={
        <Button
          label="Aplicar ajustes"
          onPress={() => {
            workouts.setState({ duration: minutes });
            router.back();
          }}
        />
      }
    >
      <Display>Quanto tempo você tem?</Display>
      <Text tone="muted">
        Cortamos séries dos acessórios primeiro. Os exercícios principais ficam.
      </Text>
      <View style={{ ...row, flexWrap: "wrap" }}>
        {[30, 45, 60, 75, 90].map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={n === minutes}
            onPress={() => set(n)}
          />
        ))}
      </View>
      {preview && (
        <Card>
          <Text weight="semibold">Com {minutes} min</Text>
          {preview.exercises.map((item) => (
            <View style={row} key={item.exercise.id}>
              <Text style={fill}>{item.exercise.name}</Text>
              <Text tone="muted">{item.sets} séries</Text>
            </View>
          ))}
          {preview.durationMin > minutes && (
            <Text tone="warning">
              Esse treino precisa de ~{preview.durationMin} min.
            </Text>
          )}
        </Card>
      )}
      <Label>Academia</Label>
      <Card>
        <Text>{profile?.gymName ?? "Nenhuma academia ativa"}</Text>
      </Card>
    </Screen>
  );
}
const clock = (n: number) =>
  `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
const go = (id: string, page = "") =>
  router.replace(`/treino/${id}${page ? `/${page}` : ""}`);
function useActive() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const active = workouts((s) => s.active);
  return active?.session.id === sessionId ? active : undefined;
}
function NoWorkout() {
  return (
    <Screen>
      <Display>Treino não encontrado</Display>
      <Button
        label="Voltar para Hoje"
        onPress={() => router.replace("/hoje")}
      />
    </Screen>
  );
}
export function Series() {
  useKeepAwake();
  const active = useActive();
  const session = active?.session;
  const item = session && nextExercise(session);
  const [values, setValues] = useState({ key: "", load: "", reps: "" });
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!active || !session) return <NoWorkout />;
  if (session.abandonedAt) return <NoWorkout />;
  if (!item || session.completedAt)
    return (
      <Screen
        header={
          <Header back={() => router.replace("/hoje")}>
            Treino {session.day.label}
          </Header>
        }
        footer={
          <Button
            label={session.completedAt ? "Ver resumo" : "Concluir treino"}
            disabled={!session.entries.length}
            onPress={() => {
              if (!session.completedAt) command({ type: "complete" });
              go(session.id, "resumo");
            }}
          />
        }
      >
        <Display>
          {session.entries.length
            ? "Tudo registrado"
            : "Nenhuma série registrada"}
        </Display>
        <Text tone="muted">{session.entries.length} séries neste treino.</Text>
      </Screen>
    );
  const entries = session.entries.filter(
    (entry) => entry.exerciseId === item.exercise.id,
  );
  const warmups = entries.length ? [] : warmupSets(item, active.profile.plates);
  const set = entries.length + 1;
  const key = `${item.exercise.id}-${set}`;
  const last = entries.at(-1);
  const load =
    values.key === key ? values.load : kg(last?.loadKg ?? item.loadKg);
  const reps = values.key === key ? values.reps : String(item.reps);
  const record = () => {
    if (set > item.sets) {
      go(session.id, "esforco");
      return;
    }
    const loadKg = decimal(load);
    const repetitions = decimal(reps);
    if (
      !(
        loadKg >= 0 &&
        loadKg <= 1000 &&
        Number.isInteger(repetitions) &&
        repetitions >= 1 &&
        repetitions <= 99
      )
    ) {
      setError("Confira o peso e o número de repetições.");
      return;
    }
    try {
      command(
        {
          type: "log_set",
          entry: {
            exerciseId: item.exercise.id,
            set,
            loadKg,
            reps: repetitions,
          },
        },
        set < item.sets ? Date.now() + item.restSec * 1000 : undefined,
      );
      if (Platform.OS !== "web")
        void Haptics.selectionAsync().catch(() => undefined);
      go(session.id, set === item.sets ? "esforco" : "descanso");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Série não registrada.");
    }
  };
  return (
    <Screen
      header={
        <Header back={() => router.replace("/hoje")}>
          <Text size={12} tone="muted" style={{ textAlign: "center" }}>
            Treino {session.day.label} ·{" "}
            {session.day.exercises.indexOf(item) + 1} de{" "}
            {session.day.exercises.length}
          </Text>
          <Text style={{ textAlign: "center" }}>
            {clock(
              Math.max(
                0,
                Math.floor((now - Date.parse(session.startedAt)) / 1000),
              ),
            )}
          </Text>
        </Header>
      }
      footer={
        <>
          {error && (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button
            label={
              set > item.sets ? "Avaliar esforço" : `Registrar série ${set}`
            }
            onPress={record}
          />
        </>
      }
    >
      <ProgressSegments
        step={session.day.exercises.indexOf(item) + 1}
        total={session.day.exercises.length}
      />
      <View style={row}>
        <Display style={fill}>{item.exercise.name}</Display>
        <Button
          variant="outline"
          label="Trocar"
          onPress={() => go(session.id, "trocar")}
        />
      </View>
      <Button
        variant="outline"
        label="Ver execução"
        onPress={() => router.push(`/treinos/exercicio/${item.exercise.id}`)}
      />
      <Card tone="dangerSurface">
        <View style={{ ...row, justifyContent: "space-between" }}>
          <Label tone="accent">Sugestão de hoje</Label>
          <Button
            label="Por quê?"
            variant="ghost"
            onPress={() =>
              router.push({
                pathname: "/porque-carga",
                params: { exerciseId: item.exercise.id },
              })
            }
          />
        </View>
        <NumberWithUnit
          value={kg(item.loadKg)}
          unit={`kg × ${item.reps} reps · ${item.sets} séries`}
        />
      </Card>
      {item.rir && (
        <Text tone="muted">
          Deixe {item.rir} repetições na reserva. Se sentir dor, interrompa o
          exercício.
        </Text>
      )}
      {warmups.length > 0 && (
        <Card>
          <Label>Aquecimento sugerido</Label>
          {warmups.map(({ loadKg, reps }, index) => (
            <Text key={reps}>
              {index + 1}. {kg(loadKg)} kg × {reps} reps
            </Text>
          ))}
          <Text tone="muted" size={12}>
            Faça antes da primeira série. Não conta para o volume nem para a
            progressão.
          </Text>
        </Card>
      )}
      {entries.map((entry) => (
        <View style={row} key={entry.set}>
          <Text tone="success">{entry.set}</Text>
          <Text style={fill}>
            {kg(entry.loadKg)} kg × {entry.reps}
          </Text>
          <Text tone="success">Registrada</Text>
        </View>
      ))}
      {set <= item.sets && (
        <Card style={{ flexDirection: "row", gap: 12 }}>
          <View style={fill}>
            <Field
              label="Carga"
              unit="kg"
              value={load}
              keyboardType="decimal-pad"
              onChangeText={(value) => setValues({ key, load: value, reps })}
            />
          </View>
          <View style={fill}>
            <Field
              label="Repetições"
              value={reps}
              keyboardType="number-pad"
              onChangeText={(value) => setValues({ key, load, reps: value })}
            />
          </View>
        </Card>
      )}
      {item.exercise.loadKind === "bar" && (
        <ListLink
          glyph={Dumbbell}
          title="Calculadora de anilhas"
          onPress={() =>
            router.push({
              pathname: "/anilhas",
              params: { load: String(decimal(load)) },
            })
          }
        />
      )}
    </Screen>
  );
}
export function Rest() {
  useKeepAwake();
  const active = useActive();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  if (!active) return <NoWorkout />;
  const { session, restUntil } = active;
  const item = nextExercise(session);
  const remaining = Math.max(0, Math.ceil(((restUntil ?? now) - now) / 1000));
  const change = (seconds: number) =>
    workouts.setState({
      active: {
        ...active,
        restUntil: Math.max(
          Date.now(),
          (restUntil ?? Date.now()) + seconds * 1000,
        ),
      },
    });
  return (
    <Screen
      header={<Header back={() => go(session.id)}>Descanso</Header>}
      footer={<Button label="Estou pronto" onPress={() => go(session.id)} />}
    >
      <View style={{ alignItems: "center", marginTop: 36 }}>
        <Ring size={232} progress={remaining / (item?.restSec ?? 120)}>
          <Display size={76}>{clock(remaining)}</Display>
          <Text tone="muted">
            {remaining
              ? `de ${clock(item?.restSec ?? 120)}`
              : "Descanso concluído"}
          </Text>
        </Ring>
      </View>
      <View style={{ ...row, flexWrap: "wrap", justifyContent: "center" }}>
        <Button variant="outline" label="−15 s" onPress={() => change(-15)} />
        <Button variant="outline" label="+15 s" onPress={() => change(15)} />
        <Button
          variant="outline"
          label="Pular"
          onPress={() => go(session.id)}
        />
      </View>
      {item && (
        <Card>
          <Label>Próxima</Label>
          <Display size={27}>
            Série{" "}
            {session.entries.filter(
              (entry) => entry.exerciseId === item.exercise.id,
            ).length + 1}
          </Display>
          <Text>
            {item.exercise.name} · {item.reps} reps
          </Text>
        </Card>
      )}
    </Screen>
  );
}
export function EffortScreen() {
  const active = useActive();
  const [effort, set] = useState<Effort>();
  if (!active) return <NoWorkout />;
  const { session } = active;
  const item = nextExercise(session);
  if (!item) return <NoWorkout />;
  const total = session.entries.filter(
    (entry) => entry.exerciseId === item.exercise.id,
  ).length;
  const finish = () => {
    const next = nextExercise(workouts.getState().active?.session ?? session);
    if (next) go(session.id);
    else {
      if (session.entries.length) {
        command({ type: "complete" });
        go(session.id, "resumo");
      } else go(session.id);
    }
  };
  return (
    <Screen
      header={<Header back={() => go(session.id)}>{item.exercise.name}</Header>}
      footer={
        <Button
          label="Continuar treino"
          disabled={!effort || !total}
          onPress={() => {
            if (effort) {
              command({
                type: "set_effort",
                exerciseId: item.exercise.id,
                effort,
              });
              finish();
            }
          }}
        />
      }
    >
      <Display>Como foi?</Display>
      <Text tone="muted">
        {total} séries · {item.exercise.name}
      </Text>
      {(["easy", "ideal", "hard"] as const).map((id, i) => (
        <Option
          key={id}
          selected={effort === id}
          title={["Fácil", "Ideal", "Difícil"][i] ?? id}
          description={
            [
              "Sobraram 3 reps ou mais",
              "Sobraram 1 a 2 reps",
              "No limite ou falhei",
            ][i]
          }
          onPress={() => set(id)}
        />
      ))}
      <Button
        variant="ghost"
        label="Sentiu dor? Avisar"
        onPress={() => {
          command({ type: "report_pain", exerciseId: item.exercise.id });
          finish();
        }}
      />
    </Screen>
  );
}
export function Swap() {
  const active = useActive();
  const [replacement, set] = useState("");
  if (!active) return <NoWorkout />;
  const { session } = active;
  const item = nextExercise(session);
  if (!item) return <NoWorkout />;
  const logged = session.entries.some(
    (entry) => entry.exerciseId === item.exercise.id,
  );
  const options = logged
    ? []
    : availableSwaps(session, item.exercise.id, active.profile);
  return (
    <Screen
      header={<Header back={() => go(session.id)}>Trocar exercício</Header>}
      footer={
        options.length ? (
          <Button
            label="Trocar só hoje"
            disabled={!replacement}
            onPress={() => {
              command({
                type: "swap_exercise",
                exerciseId: item.exercise.id,
                replacementId: replacement,
              });
              go(session.id);
            }}
          />
        ) : undefined
      }
    >
      <Display>Por que trocar?</Display>
      <Label>Mesmo músculo, mesmo estímulo</Label>
      {options.length ? (
        options.map((ex) => (
          <Option
            key={ex.id}
            icon={Dumbbell}
            title={ex.name}
            description={ex.muscle}
            selected={ex.id === replacement}
            onPress={() => set(ex.id)}
          />
        ))
      ) : (
        <Text tone="muted">
          {logged
            ? "Já existem séries registradas para este exercício."
            : "Sem alternativas compatíveis com sua academia e suas restrições."}
        </Text>
      )}
      <Button
        variant="ghost"
        label="Senti dor neste exercício"
        onPress={() => {
          command({ type: "report_pain", exerciseId: item.exercise.id });
          go(session.id);
        }}
      />
    </Screen>
  );
}
export function Summary() {
  const active = useActive();
  const history = workouts((s) => s.history);
  const ai = useWorkoutSummary(
    active?.session.id,
    Boolean(active?.session.completedAt && !active.queue.length),
  );
  if (!active?.session.completedAt) return <NoWorkout />;
  const { session } = active;
  const share = () =>
    router.push({
      pathname: "/editor-story",
      params: { sessionId: session.id },
    });
  return (
    <Screen
      header={<Header back={() => router.replace("/hoje")} />}
      footer={
        <>
          <Button label="Compartilhar treino" onPress={share} />
          <Button
            label="Concluir"
            variant="outline"
            onPress={() => router.replace("/hoje")}
          />
        </>
      }
    >
      <Label tone="success">Treino {session.day.label} concluído</Label>
      <Display>{session.day.focus} em dia</Display>
      <View style={row}>
        {[
          [
            "Tempo",
            `${Math.max(1, Math.round((Date.parse(session.completedAt ?? session.startedAt) - Date.parse(session.startedAt)) / 60000))} min`,
          ],
          ["Volume", `${kg(sessionVolume(session))} kg`],
          ["Séries", String(session.entries.length)],
        ].map(([title, value]) => (
          <Card style={fill} key={title}>
            <Text size={12} tone="muted">
              {title}
            </Text>
            <Display size={25}>{value}</Display>
          </Card>
        ))}
      </View>
      <Card tone="iceSurface">
        <Label tone="ice">Resumo do treino</Label>
        <Text>
          Você registrou {session.entries.length} séries em{" "}
          {new Set(session.entries.map((entry) => entry.exerciseId)).size}{" "}
          exercícios.
        </Text>
        {ai.query.data?.status === "ready" ? (
          <>
            <Label tone="ice">Resumo da IA</Label>
            <Text weight="semibold">{ai.query.data.headline}</Text>
            <Text>{ai.query.data.body}</Text>
          </>
        ) : (
          ai.enabled && (
            <>
              <Text tone="muted" size={12}>
                Opcional: ao gerar, você autoriza enviar apenas quantidade de
                exercícios, séries e volume à OpenAI.
              </Text>
              <Button
                variant="outline"
                label={
                  ai.request.isPending || ai.query.data?.status === "processing"
                    ? "Gerando resumo…"
                    : "Gerar resumo com IA"
                }
                disabled={
                  ai.request.isPending || ai.query.data?.status === "processing"
                }
                onPress={() => ai.request.mutate()}
              />
              {(ai.request.isError ||
                ai.request.data?.status === "fallback") && (
                <Text tone="muted" size={12}>
                  Resumo por IA indisponível. Os dados do seu treino continuam
                  acima.
                </Text>
              )}
            </>
          )
        )}
        {Boolean(active.queue.length) && (
          <Text tone="muted">Sincronização pendente.</Text>
        )}
      </Card>
      {sessionRecords(session, history).map((record) => (
        <ListLink
          key={record.exercise.id}
          title={`Recorde · ${record.exercise.name}`}
          subtitle={`${kg(record.entry.loadKg)} kg × ${record.entry.reps}`}
          onPress={() =>
            router.push({
              pathname: "/treino/[sessionId]/recorde",
              params: { sessionId: session.id, exerciseId: record.exercise.id },
            })
          }
        />
      ))}
      {recordMetrics(session, history)
        .filter((item) => item.metric !== "heaviest")
        .map((item) => {
          const exercise = session.day.exercises.find(
            ({ exercise }) => exercise.id === item.exerciseId,
          )?.exercise;
          const title =
            item.metric === "e1rm"
              ? "1RM estimado"
              : item.metric === "reps_at_load"
                ? `Repetições com ${kg(item.loadKg ?? 0)} kg`
                : "Volume do exercício";
          const unit = item.metric === "reps_at_load" ? "reps" : "kg";
          return (
            <View
              key={`${item.exerciseId}:${item.metric}:${item.loadKg ?? 0}`}
              style={row}
            >
              <Text style={fill}>
                {exercise?.name} · {title}
              </Text>
              <Text tone="success">
                {kg(item.value)} {unit}
              </Text>
            </View>
          );
        })}
      {session.day.exercises.map(({ exercise }) => {
        const entries = session.entries.filter(
          (entry) => entry.exerciseId === exercise.id,
        );
        return entries.length ? (
          <View key={exercise.id} style={row}>
            <Text style={fill}>{exercise.name}</Text>
            <Text tone="muted">{entries.length} séries</Text>
          </View>
        ) : null;
      })}
    </Screen>
  );
}
const reasons: Record<Prescription["ruleId"], string> = {
  injury_trial:
    "Retorno gradual: use carga leve e deixe três repetições na reserva. Se sentir dor, pare e registre o relato.",
  first_session:
    "A carga inicial considera o equipamento e as cargas que você informou. Ajuste se precisar e registre seu esforço.",
  hit_target_easy:
    "Você bateu a meta e ainda tinha repetições na reserva. Aumentamos a carga.",
  hit_target_ideal:
    "Você bateu a meta com esforço ideal. Subimos para o próximo peso disponível.",
  hit_target_hard:
    "Mantivemos a carga para consolidar as repetições com controle.",
  missed_once: "Você não fechou todas as repetições. Vamos repetir a carga.",
  missed_twice:
    "Você ficou abaixo da meta duas vezes. Reduzimos a carga para retomar a progressão.",
  jump_too_large:
    "O menor salto disponível é grande. Antes de subir o peso, vamos acrescentar uma repetição.",
  progressing_reps:
    "Você completou as séries com margem. Vamos acrescentar uma repetição.",
  deload_week:
    "Reduzimos carga e séries nesta semana para recuperar antes do próximo bloco.",
};
export function Rationale() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const active = workouts((s) => s.active);
  const history = workouts((s) => s.history);
  const program = onboarding((s) => s.program);
  const profile = onboarding((s) => s.profile);
  const base = program?.days[history.length % program.days.length];
  const week = program
    ? Math.floor(history.length / program.days.length) + 1
    : 1;
  const current = (
    active && !active.session.completedAt && !active.session.abandonedAt
      ? active.session.day
      : base &&
        prescribeDay(
          base,
          history,
          profile?.plates ?? [],
          week === program?.deloadWeek,
        )
  )?.exercises.find((entry) => entry.exercise.id === exerciseId);
  return (
    <Screen
      header={<Header back={() => router.back()}>Por que esse peso?</Header>}
      footer={<Button label="Entendi" onPress={() => router.back()} />}
    >
      <Label tone="accent">Sugestão de hoje</Label>
      {current ? (
        <>
          <Display>{current.exercise.name}</Display>
          <NumberWithUnit
            value={kg(current.loadKg)}
            unit={`kg × ${current.reps}`}
          />
          <Card>
            <Text weight="semibold">
              {current.ruleId === "first_session"
                ? "Primeira sessão"
                : "Progressão do exercício"}
            </Text>
            <Text tone="muted">{reasons[current.ruleId]}</Text>
          </Card>
          <ListLink
            title="Veja a metodologia"
            onPress={() => router.push("/ciencia")}
          />
        </>
      ) : (
        <Text tone="muted">Sugestão indisponível.</Text>
      )}
    </Screen>
  );
}
export function PlateCalculator() {
  const { load } = useLocalSearchParams<{ load: string }>();
  const inventory = onboarding((s) => s.profile?.plates ?? []);
  const [bar, setBar] = useState(20);
  const target = Number(load);
  const result = plates(Number.isFinite(target) ? target : bar, inventory, bar);
  return (
    <Screen
      header={
        <Header back={() => router.back()}>Calculadora de anilhas</Header>
      }
    >
      <NumberWithUnit value={kg(result.loadKg)} unit="kg no total" />
      <Card>
        <Label>Em cada lado</Label>
        <View style={{ ...row, justifyContent: "center", minHeight: 100 }}>
          <Display size={30}>
            {result.perSide.length
              ? result.perSide.map(kg).join(" + ")
              : "Barra vazia"}
          </Display>
        </View>
      </Card>
      <Label>Suas anilhas (pares)</Label>
      <Text tone="muted">
        {inventory.length
          ? inventory.map(kg).join(" · ")
          : "Nenhuma anilha cadastrada"}
      </Text>
      <View style={row}>
        {[20, 15].map((n) => (
          <Chip
            key={n}
            label={`Barra ${n} kg`}
            selected={bar === n}
            onPress={() => setBar(n)}
          />
        ))}
      </View>
    </Screen>
  );
}
