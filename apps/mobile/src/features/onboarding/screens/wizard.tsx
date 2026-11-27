import { e1rm, kg, plateSizes } from "@rigor/domain";
import { ptBR } from "@rigor/i18n";
import {
  equipment,
  experiences,
  goals,
  lifts,
  presets,
  regions,
  triggers,
} from "@rigor/shared-types";
import { router } from "expo-router";
import {
  ArrowUp,
  Bell,
  Camera,
  Dumbbell,
  Heart,
  House,
  Lock,
  Target,
  Watch,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { z } from "zod";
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
  Option,
  ProgressSegments,
  row,
  Screen,
  Symbol,
  Text,
  Toggle,
} from "../../../ui";
import { useStartOnboarding } from "../api";
import { decimal, onboarding, steps } from "../store";

const titles = [
  "Qual é o seu objetivo?",
  "Há quanto tempo você treina?",
  "Sobre você",
  "Sua rotina",
  "Onde você treina?",
  "Confira os equipamentos",
  "Algum movimento dói?",
  "Sabe suas cargas?",
  "Treine no dia certo",
];
const descriptions = [
  "Define o volume, as faixas de repetição e o ritmo de progressão.",
  "Iniciantes progridem rápido; quem treina há anos precisa de mais estratégia.",
  "Usamos para estimar as cargas iniciais e calcular sua pontuação de força.",
  "Montamos o plano para caber na sua semana. Dá para mudar a qualquer momento.",
  "O plano só usa o que existe na sua academia.",
  "Marcamos os equipamentos do local escolhido. Desmarque o que falta.",
  "Adaptamos os exercícios e a cada 2 semanas perguntamos como você está.",
  "Uma série recente de cada já basta. Não sabe? Sem problema: a gente calibra no primeiro treino.",
  "Com sono e batimentos, a Rigor indica se hoje é dia de forçar ou de pegar leve.",
];
export const goalNames = [
  "Ganhar massa",
  "Ficar mais forte",
  "Definir",
  "Saúde e condicionamento",
];
export const experienceNames = [
  "Começando agora",
  "Menos de 1 ano",
  "1 a 3 anos",
  "Mais de 3 anos",
];
const equipmentNames = [
  "Barra olímpica",
  "Halteres",
  "Banco",
  "Elásticos",
  "Rack",
  "Leg press 45°",
  "Puxador alto",
  "Polia",
  "Cadeira flexora",
  "Cadeira extensora",
  "Smith",
];
const liftNames = [
  "Supino reto",
  "Agachamento livre",
  "Remada curvada",
  "Levantamento terra",
];
const injuryNames = [
  "Acima da cabeça",
  "Empurrar",
  "Puxar",
  "Flexão profunda",
  "Inclinar o tronco",
];
export const dayNames = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
const defaultDays: Record<number, number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};
const bodySchema = z.object({
  age: z.number().int().min(16).max(100),
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(25).max(400),
  sex: z.enum(["male", "female", "other"]),
});
const toggle = <T,>(items: T[], item: T): T[] =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
const chips = { ...row, gap: 6, flexWrap: "wrap" } as const;

export function Welcome() {
  const start = useStartOnboarding();
  const { width } = useWindowDimensions();
  const size = Math.min(76, (width - 48) * 0.222);
  return (
    <Screen
      bodyStyle={{
        paddingTop: 60,
        paddingHorizontal: 24,
        paddingBottom: 32,
        gap: 24,
      }}
    >
      <Symbol width={56} />
      <View style={{ paddingVertical: 5 }}>
        <Display size={size} lineHeight={Math.round(size * 0.9)}>
          {ptBR.welcome.title}
        </Display>
        <Display size={size} lineHeight={Math.round(size * 0.9)} tone="primary">
          {ptBR.welcome.punchline}
        </Display>
      </View>
      <Text size={17} tone="muted">
        {ptBR.welcome.description}
      </Text>
      <View style={{ flexGrow: 1, minHeight: 40 }} />
      <Card
        tone="dangerSurface"
        style={{ paddingVertical: 18, paddingHorizontal: 20, gap: 6 }}
      >
        <Label tone="accent">{ptBR.welcome.preview}</Label>
        <View style={{ ...row, alignItems: "baseline" }}>
          <Display size={52}>65</Display>
          <Text tone="muted">kg ×</Text>
          <Display size={52}>8</Display>
        </View>
        <Text size={13} tone="muted">
          {ptBR.welcome.note}
        </Text>
      </Card>
      <View style={{ gap: 8 }}>
        {start.isError && (
          <Text tone="warning" accessibilityRole="alert">
            Não deu para iniciar. Confira a conexão e tente de novo.
          </Text>
        )}
        <Button
          label={
            start.isPending
              ? "Iniciando…"
              : start.isError
                ? ptBR.retry
                : ptBR.start
          }
          disabled={start.isPending}
          onPress={() =>
            start.mutate(undefined, {
              onSuccess: () => {
                onboarding.setState({ started: true });
                router.push("/objetivo");
              },
            })
          }
        />
        <Button
          label={ptBR.login}
          variant="outline"
          onPress={() => router.push("/entrar")}
        />
      </View>
    </Screen>
  );
}

export function Wizard({ index }: { index: number }) {
  const { draft, patch, preset, mark } = onboarding();
  const [error, setError] = useState("");
  const [more, showMore] = useState(false);
  const [liftText, setLiftText] = useState<Record<string, string>>({});
  const [activeRegion, setActiveRegion] = useState<(typeof regions)[number]>();
  const next = (skip = false) => {
    if (index === 0 && !draft.goal) return setError("Escolha um objetivo.");
    if (index === 1 && !draft.experience)
      return setError("Escolha sua experiência.");
    if (
      index === 2 &&
      !bodySchema.safeParse({
        ...draft,
        age: decimal(draft.age),
        heightCm: decimal(draft.heightCm),
        weightKg: decimal(draft.weightKg),
      }).success
    )
      return setError(
        "Confira sexo, idade (16–100), altura (100–250 cm) e peso (25–400 kg).",
      );
    if (index === 3 && draft.days.length !== draft.daysPerWeek)
      return setError(`Marque ${draft.daysPerWeek} dias na semana.`);
    if (
      index === 6 &&
      draft.injuries.some((injury) => injury.triggers.length === 0) &&
      !skip
    )
      return setError("Selecione ao menos um movimento para cada região.");
    if (index === 6 && skip) patch({ injuries: [] });
    if (index === 7) {
      const valid = Object.fromEntries(
        lifts.flatMap((lift) => {
          const base = draft.lifts[lift];
          const loadKg = decimal(
            liftText[`${lift}-kg`] ?? (base ? kg(base.loadKg) : ""),
          );
          const reps = decimal(
            liftText[`${lift}-reps`] ?? (base ? String(base.reps) : ""),
          );
          return Number.isFinite(loadKg) || Number.isFinite(reps)
            ? [[lift, { loadKg, reps }]]
            : [];
        }),
      );
      if (
        !skip &&
        Object.values(valid).some(
          ({ loadKg, reps }) =>
            !(
              loadKg > 0 &&
              loadKg <= 500 &&
              Number.isInteger(reps) &&
              reps >= 1 &&
              reps <= 15
            ),
        )
      )
        return setError(
          "Use carga entre 0 e 500 kg e entre 1 e 15 repetições.",
        );
      patch({ lifts: skip ? {} : valid });
    }
    mark(index + 1);
    const nextStep = steps[index + 1];
    router.push(nextStep ? `/${nextStep}` : "/gerando");
  };
  const back = () => {
    mark(Math.max(0, index - 1));
    if (router.canGoBack()) router.back();
    else {
      const previous = steps[index - 1];
      router.replace(previous ? `/${previous}` : "/bem-vindo");
    }
  };
  const current =
    draft.injuries.find((x) => x.region === activeRegion) ??
    draft.injuries.at(-1);
  let content: ReactNode;
  switch (index) {
    case 0:
      content = goals.map((id, i) => (
        <Option
          key={id}
          title={goalNames[i] ?? id}
          description={
            [
              "Hipertrofia: 6 a 12 reps, mais volume",
              "Força: cargas altas, 3 a 6 reps",
              "Perder gordura mantendo o músculo",
              "Treinar bem, sem foco em número",
            ][i]
          }
          icon={[Target, Dumbbell, ArrowUp, Heart][i]}
          selected={draft.goal === id}
          onPress={() => patch({ goal: id })}
        />
      ));
      break;
    case 1:
      content = experiences.map((id, i) => (
        <Option
          key={id}
          title={experienceNames[i] ?? id}
          description={
            [
              "Vídeos e dicas de execução em todo exercício",
              "Progressão linear, subindo carga toda semana",
              "Progressão por faixa de reps e ciclos de 6 a 8 semanas",
              "Periodização, deloads e controle de esforço por série",
            ][i]
          }
          selected={draft.experience === id}
          onPress={() => patch({ experience: id })}
        />
      ));
      break;
    case 2:
      content = (
        <>
          <Label>Sexo</Label>
          <View style={chips}>
            {(["male", "female", "other"] as const).map((id, i) => (
              <Chip
                key={id}
                label={["Masculino", "Feminino", "Outro"][i] ?? id}
                selected={draft.sex === id}
                onPress={() => patch({ sex: id })}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["age", "heightCm"] as const).map((key, i) => (
              <View style={fill} key={key}>
                <Field
                  label={i ? "Altura" : "Idade"}
                  unit={i ? "cm" : "anos"}
                  keyboardType={i ? "decimal-pad" : "number-pad"}
                  maxLength={6}
                  value={draft[key]}
                  onChangeText={(value) => patch({ [key]: value })}
                />
              </View>
            ))}
          </View>
          <Field
            label="Peso"
            unit="kg"
            keyboardType="decimal-pad"
            maxLength={6}
            value={draft.weightKg}
            onChangeText={(weightKg) => patch({ weightKg })}
          />
          <Card style={row}>
            <Icon glyph={Lock} tone="muted" size={16} />
            <Text size={13} tone="muted" style={fill}>
              Esses dados ficam só no seu perfil. Ninguém mais vê.
            </Text>
          </Card>
        </>
      );
      break;
    case 3:
      content = (
        <>
          <Label>Dias por semana</Label>
          <View style={chips}>
            {[2, 3, 4, 5, 6]
              .filter(
                (n) =>
                  n !== 6 ||
                  !["new", "beginner"].includes(draft.experience ?? ""),
              )
              .map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  selected={draft.daysPerWeek === n}
                  onPress={() =>
                    patch({ daysPerWeek: n, days: defaultDays[n] ?? [] })
                  }
                />
              ))}
          </View>
          <Label>Quais dias</Label>
          <View style={chips}>
            {dayNames.map((day, i) => (
              <Chip
                key={day}
                label={`${day.slice(0, 3)}.`}
                circle
                selected={draft.days.includes(i + 1)}
                onPress={() => patch({ days: toggle(draft.days, i + 1) })}
              />
            ))}
          </View>
          <Label>Duração de cada treino</Label>
          <View style={chips}>
            {[30, 45, 60, 75, 90].map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={draft.durationMin === n}
                onPress={() => patch({ durationMin: n })}
              />
            ))}
          </View>
          <Text size={12} tone="muted">
            minutos
          </Text>
          <Card tone="iceSurface" style={row}>
            <Display size={38} tone="ice">
              {Math.floor(draft.durationMin / 3) - 2}–
              {Math.floor(draft.durationMin / 3)}
            </Display>
            <Text size={13} style={fill}>
              séries por treino cabem em cerca de {draft.durationMin} min, com
              aquecimento e descanso.
            </Text>
          </Card>
        </>
      );
      break;
    case 4:
      content = (
        <>
          {presets.map((id, i) => (
            <Option
              key={id}
              title={
                ["Academia completa", "Academia pequena", "Em casa"][i] ?? id
              }
              description={
                [
                  "Máquinas, polias, barras e halteres",
                  "Prédio, condomínio, hotel",
                  "Halteres, elásticos ou peso do corpo",
                ][i]
              }
              icon={[House, Dumbbell, House][i]}
              selected={draft.preset === id}
              onPress={() => preset(id)}
            />
          ))}
          <Field
            label="Nome da academia"
            placeholder="Academia do bairro"
            maxLength={80}
            value={draft.gymName}
            onChangeText={(gymName) => patch({ gymName })}
          />
          <Text tone="muted" size={13}>
            Treina em mais de um lugar? Você adiciona outras academias depois,
            cada uma com seus equipamentos e recordes.
          </Text>
        </>
      );
      break;
    case 5:
      content = (
        <>
          <Card tone="iceSurface" style={row}>
            <Icon glyph={Camera} tone="ice" />
            <View style={fill}>
              <Text weight="semibold">Fotografar a faixa de peso</Text>
              <Text size={12} tone="muted">
                Disponível depois de criar a conta.
              </Text>
            </View>
          </Card>
          <Label>Equipamentos · {draft.equipment.length} selecionados</Label>
          {equipment.slice(0, more ? equipment.length : 6).map((id, i) => (
            <Option
              key={id}
              check
              title={equipmentNames[i] ?? id}
              selected={draft.equipment.includes(id)}
              onPress={() => patch({ equipment: toggle(draft.equipment, id) })}
            />
          ))}
          <Button
            variant="ghost"
            label={more ? "Mostrar menos" : `Ver todos os ${equipment.length}`}
            onPress={() => showMore(!more)}
          />
          <Label>Anilhas disponíveis (kg)</Label>
          <View style={chips}>
            {plateSizes.map((n) => (
              <Chip
                key={n}
                label={kg(n)}
                selected={draft.plates.includes(n)}
                onPress={() => patch({ plates: toggle(draft.plates, n) })}
              />
            ))}
          </View>
        </>
      );
      break;
    case 6:
      content = (
        <>
          <Card>
            <Toggle
              label="Autorizo usar as restrições que indicar para adaptar meu treino."
              value={draft.healthConsent ?? false}
              onChange={(healthConsent) =>
                patch({
                  healthConsent,
                  ...(healthConsent ? {} : { injuries: [] }),
                })
              }
            />
            <Text size={12} tone="muted">
              Opcional. Você pode continuar sem informar lesões.
            </Text>
          </Card>
          {draft.healthConsent && (
            <View style={chips}>
              {regions.map((region) => (
                <Chip
                  key={region}
                  label={region}
                  selected={draft.injuries.some((i) => i.region === region)}
                  onPress={() => {
                    setActiveRegion(region);
                    patch({
                      injuries: draft.injuries.some((i) => i.region === region)
                        ? draft.injuries.filter((i) => i.region !== region)
                        : [
                            ...draft.injuries,
                            { region, side: "both", triggers: [] },
                          ],
                    });
                  }}
                />
              ))}
            </View>
          )}
          {current && (
            <Card tone="raised">
              <Text weight="semibold">{current.region}</Text>
              <Label>Qual lado</Label>
              <View style={chips}>
                {(["left", "right", "both"] as const).map((side, i) => (
                  <Chip
                    key={side}
                    label={["Esquerdo", "Direito", "Ambos"][i] ?? side}
                    selected={current.side === side}
                    onPress={() =>
                      patch({
                        injuries: draft.injuries.map((injury) =>
                          injury.region === current.region
                            ? { ...injury, side }
                            : injury,
                        ),
                      })
                    }
                  />
                ))}
              </View>
              <Label>Dói quando</Label>
              <View style={chips}>
                {triggers.map((trigger, i) => (
                  <Chip
                    key={trigger}
                    label={injuryNames[i] ?? trigger}
                    selected={current.triggers.includes(trigger)}
                    onPress={() =>
                      patch({
                        injuries: draft.injuries.map((injury) =>
                          injury.region === current.region
                            ? {
                                ...injury,
                                triggers: toggle(injury.triggers, trigger),
                              }
                            : injury,
                        ),
                      })
                    }
                  />
                ))}
              </View>
            </Card>
          )}
          <Text tone="muted" size={12}>
            A Rigor adapta o treino, mas não substitui avaliação médica. Dor
            forte ou persistente: procure um profissional.
          </Text>
        </>
      );
      break;
    case 7: {
      const bench = decimal(
        liftText["bench-press-kg"] ??
          String(draft.lifts["bench-press"]?.loadKg ?? ""),
      );
      const reps = decimal(
        liftText["bench-press-reps"] ??
          String(draft.lifts["bench-press"]?.reps ?? ""),
      );
      content = (
        <>
          {lifts.map((lift, i) => (
            <Card key={lift} style={row}>
              <Text size={13} weight="semibold" style={fill}>
                {liftNames[i]}
              </Text>
              <View style={{ width: 74 }}>
                <Field
                  label="Carga (kg)"
                  keyboardType="decimal-pad"
                  maxLength={6}
                  placeholder="–"
                  value={
                    liftText[`${lift}-kg`] ??
                    (draft.lifts[lift] ? kg(draft.lifts[lift].loadKg) : "")
                  }
                  onChangeText={(value) =>
                    setLiftText({ ...liftText, [`${lift}-kg`]: value })
                  }
                />
              </View>
              <View style={{ width: 63 }}>
                <Field
                  label="Reps"
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="–"
                  value={
                    liftText[`${lift}-reps`] ??
                    String(draft.lifts[lift]?.reps ?? "")
                  }
                  onChangeText={(value) =>
                    setLiftText({ ...liftText, [`${lift}-reps`]: value })
                  }
                />
              </View>
            </Card>
          ))}
          {bench > 0 && reps >= 1 && reps <= 15 && (
            <Card tone="iceSurface">
              <Text>
                Pelo supino, sua carga máxima estimada é de{" "}
                {kg(e1rm(bench, reps))} kg. Começamos um pouco abaixo e subimos
                a partir do que você fizer.
              </Text>
            </Card>
          )}
        </>
      );
      break;
    }
    default:
      content = (
        <>
          {[
            [
              Heart,
              "Saúde no aparelho",
              "Sono, variabilidade cardíaca e frequência em repouso.",
            ],
            [Watch, "Apple Watch", "Registre séries e descanso pelo relógio."],
            [Bell, "Lembretes de treino", "No dia e horário do seu treino."],
          ].map(([icon, title, description]) => (
            <Card key={String(title)} style={row}>
              <Icon glyph={icon as typeof Heart} />
              <View style={fill}>
                <Text weight="semibold">{String(title)}</Text>
                <Text tone="muted" size={12}>
                  {String(description)}
                </Text>
                <Text size={12} tone="ice">
                  Não disponível nesta versão.
                </Text>
              </View>
            </Card>
          ))}
          <Card tone="raised">
            <Label>Prontidão de hoje · exemplo</Label>
            <Display tone="success">82</Display>
            <Text size={12} tone="muted">
              Exemplo: dormiu 7h40 e a variabilidade está acima da média.
            </Text>
          </Card>
        </>
      );
  }
  return (
    <Screen
      header={
        <Header
          back={back}
          right={
            <Text size={12} tone="muted">
              {index + 1}/9
            </Text>
          }
        >
          <ProgressSegments step={index + 1} total={9} />
        </Header>
      }
      footer={
        <>
          {error && (
            <Text tone="warning" accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button label={ptBR.continue} onPress={() => next()} />
          {index >= 6 && (
            <Button
              label={
                index === 6
                  ? "Nada dói"
                  : index === 7
                    ? "Pular: calibrar no primeiro treino"
                    : "Agora não"
              }
              variant="ghost"
              onPress={() => next(true)}
            />
          )}
        </>
      }
      bodyStyle={{ gap: 10 }}
    >
      <Display>{titles[index]}</Display>
      <Text tone="muted" style={{ marginBottom: 8 }}>
        {descriptions[index]}
      </Text>
      {content}
    </Screen>
  );
}
