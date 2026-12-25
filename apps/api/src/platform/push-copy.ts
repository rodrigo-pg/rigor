/**
 * Push texts by kind, rendered per device language at send time. Queued jobs
 * store only the kind and numeric params, never rendered text. pt-BR is the
 * source and the fallback. Texts must not contain health details.
 */
export type PushLocale = "pt-BR" | "en" | "es";
export const pushLocales = ["pt-BR", "en", "es"] as const;

type Params = Record<string, number>;
type Render = (p: Params) => { title: string; body: string };
const n = (p: Params, key: string) => p[key] ?? 0;
const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

const catalog = {
  export_ready: {
    "pt-BR": () => ({
      title: "Seus dados estão prontos",
      body: "Baixe sua exportação no app em até 7 dias.",
    }),
    en: () => ({
      title: "Your data is ready",
      body: "Download your export in the app within 7 days.",
    }),
    es: () => ({
      title: "Tus datos están listos",
      body: "Descarga tu exportación en la app en un plazo de 7 días.",
    }),
  },
  supplement_reminder: {
    "pt-BR": () => ({
      title: "Lembrete do dia",
      body: "Hora do item que você agendou na Rigor.",
    }),
    en: () => ({
      title: "Daily reminder",
      body: "Time for the item you scheduled on Rigor.",
    }),
    es: () => ({
      title: "Recordatorio del día",
      body: "Es la hora del elemento que programaste en Rigor.",
    }),
  },
  water_reminder: {
    "pt-BR": () => ({
      title: "Pausa para a água",
      body: "Que tal um copo agora? Registre na Rigor.",
    }),
    en: () => ({
      title: "Water break",
      body: "How about a glass now? Log it on Rigor.",
    }),
    es: () => ({
      title: "Pausa para el agua",
      body: "¿Qué tal un vaso ahora? Regístralo en Rigor.",
    }),
  },
  weekly_review: {
    "pt-BR": () => ({
      title: "Revisão da semana",
      body: "Sua revisão de alimentação da semana está pronta.",
    }),
    en: () => ({
      title: "Weekly review",
      body: "Your weekly nutrition review is ready.",
    }),
    es: () => ({
      title: "Revisión semanal",
      body: "Tu revisión semanal de alimentación está lista.",
    }),
  },
  challenge_closed: {
    "pt-BR": () => ({
      title: "Desafio encerrado",
      body: "Veja o progresso do seu grupo na Rigor.",
    }),
    en: () => ({
      title: "Challenge ended",
      body: "See how your group did on Rigor.",
    }),
    es: () => ({
      title: "Desafío terminado",
      body: "Mira el progreso de tu grupo en Rigor.",
    }),
  },
  streak_risk: {
    "pt-BR": (p) => ({
      title: "Sequência em risco",
      body: `Faltam ${plural(n(p, "remaining"), "treino", "treinos")} para manter ${plural(n(p, "streak"), "semana", "semanas")}.`,
    }),
    en: (p) => ({
      title: "Streak at risk",
      body: `${plural(n(p, "remaining"), "workout", "workouts")} left to keep your ${plural(n(p, "streak"), "week", "weeks")}.`,
    }),
    es: (p) => ({
      title: "Racha en riesgo",
      body: `Te ${n(p, "remaining") === 1 ? "falta" : "faltan"} ${plural(n(p, "remaining"), "entrenamiento", "entrenamientos")} para mantener ${plural(n(p, "streak"), "semana", "semanas")}.`,
    }),
  },
  freeze_available: {
    "pt-BR": () => ({
      title: "Proteção disponível",
      body: "Você pode usar uma proteção de sequência até meio-dia.",
    }),
    en: () => ({
      title: "Protection available",
      body: "You can use a streak protection until noon.",
    }),
    es: () => ({
      title: "Protección disponible",
      body: "Puedes usar una protección de racha hasta el mediodía.",
    }),
  },
  injury_checkin: {
    "pt-BR": () => ({
      title: "Check-in quinzenal",
      body: "Conte como está a região com restrição para ajustarmos seus treinos.",
    }),
    en: () => ({
      title: "Biweekly check-in",
      body: "Tell us how the restricted area feels so we can adjust your workouts.",
    }),
    es: () => ({
      title: "Control quincenal",
      body: "Cuéntanos cómo está la zona con restricción para ajustar tus entrenamientos.",
    }),
  },
  recap_ready: {
    "pt-BR": (p) => ({
      title: "Sua retrospectiva chegou",
      body: `Veja como foi o seu mês de treino: ${plural(n(p, "workouts"), "treino", "treinos")}.`,
    }),
    en: (p) => ({
      title: "Your recap is here",
      body: `See how your training month went: ${plural(n(p, "workouts"), "workout", "workouts")}.`,
    }),
    es: (p) => ({
      title: "Tu resumen llegó",
      body: `Mira cómo fue tu mes de entrenamiento: ${plural(n(p, "workouts"), "entrenamiento", "entrenamientos")}.`,
    }),
  },
  premium_welcome: {
    "pt-BR": () => ({
      title: "Bem-vindo ao Premium",
      body: "Seus treinos e recursos Premium estão liberados.",
    }),
    en: () => ({
      title: "Welcome to Premium",
      body: "Your workouts and Premium features are unlocked.",
    }),
    es: () => ({
      title: "Bienvenido a Premium",
      body: "Tus entrenamientos y funciones Premium están disponibles.",
    }),
  },
} satisfies Record<string, Record<PushLocale, Render>>;

export type PushKind = keyof typeof catalog;
export const pushKinds = Object.keys(catalog) as [PushKind, ...PushKind[]];

export function pushText(
  locale: string | null | undefined,
  kind: PushKind,
  params: Params = {},
) {
  const key: PushLocale = (pushLocales as readonly string[]).includes(
    locale ?? "",
  )
    ? (locale as PushLocale)
    : "pt-BR";
  return catalog[kind][key](params);
}
