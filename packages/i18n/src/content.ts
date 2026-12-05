import type { Locale } from "./index";

/**
 * Domain content keyed by the exact pt-BR source text. A changed source
 * falls back to pt-BR instead of inheriting a stale translation.
 */
const texts: Record<string, readonly [en: string, es: string]> = {
  // Training splits and focus
  "Corpo inteiro": ["Full body", "Cuerpo completo"],
  Superior: ["Upper body", "Tren superior"],
  Inferior: ["Lower body", "Tren inferior"],
  Empurrar: ["Push", "Empuje"],
  Puxar: ["Pull", "Tirón"],
  Pernas: ["Legs", "Piernas"],
  Glúteos: ["Glutes", "Glúteos"],
  Posteriores: ["Hamstrings", "Isquiotibiales"],
  // Creator plans
  "Glúteo de aço": ["Steel glutes", "Glúteos de acero"],
  "Força 5×5": ["Strength 5×5", "Fuerza 5×5"],
  "Ênfase em glúteos e posteriores com progressão em três fases.": [
    "Focus on glutes and hamstrings with a three-phase progression.",
    "Énfasis en glúteos e isquiotibiales con progresión en tres fases.",
  ],
  "Básicos com barra, cinco séries de cinco e progressão linear.": [
    "Barbell basics, five sets of five and linear progression.",
    "Básicos con barra, cinco series de cinco y progresión lineal.",
  ],
  "3 fases": ["3 phases", "3 fases"],
  Força: ["Strength", "Fuerza"],
  Treinador: ["Coach", "Entrenador"],
  Treinadora: ["Coach", "Entrenadora"],
  Base: ["Foundation", "Base"],
  Volume: ["Volume", "Volumen"],
  Intensidade: ["Intensity", "Intensidad"],
  Adaptação: ["Adaptation", "Adaptación"],
  Progressão: ["Progression", "Progresión"],
  Consolidação: ["Consolidation", "Consolidación"],
  "Técnica e volume moderado": [
    "Technique and moderate volume",
    "Técnica y volumen moderado",
  ],
  "Mais séries, foco em glúteo e posteriores": [
    "More sets, focused on glutes and hamstrings",
    "Más series, con foco en glúteos e isquiotibiales",
  ],
  "Cargas altas, menos reps": [
    "Heavy loads, fewer reps",
    "Cargas altas, menos repeticiones",
  ],
  "Cargas confortáveis e técnica": [
    "Comfortable loads and technique",
    "Cargas cómodas y técnica",
  ],
  "Saltos pequenos a cada sessão": [
    "Small jumps every session",
    "Pequeños aumentos en cada sesión",
  ],
  "Mantém as cargas e reduz o volume": [
    "Keep the loads and reduce the volume",
    "Mantiene las cargas y reduce el volumen",
  ],
  "Superior A": ["Upper A", "Superior A"],
  "Superior B": ["Upper B", "Superior B"],
  "Inferior A": ["Lower A", "Inferior A"],
  "Inferior B": ["Lower B", "Inferior B"],
  "Treino A": ["Workout A", "Entrenamiento A"],
  "Treino B": ["Workout B", "Entrenamiento B"],
  "Treino C": ["Workout C", "Entrenamiento C"],
  // Methodology studies (citations and DOIs are never translated)
  "Volume semanal": ["Weekly volume", "Volumen semanal"],
  "Mais séries por músculo, até certo ponto, tendem a dar mais hipertrofia.": [
    "More sets per muscle, up to a point, tend to produce more hypertrophy.",
    "Más series por músculo, hasta cierto punto, tienden a producir más hipertrofia.",
  ],
  "O plano organiza o volume da semana em séries de trabalho.": [
    "Your plan organizes the week's volume into working sets.",
    "El plan organiza el volumen de la semana en series de trabajo.",
  ],
  Frequência: ["Frequency", "Frecuencia"],
  "Distribuir o volume em mais dias evita treinos muito longos.": [
    "Spreading volume across more days avoids overly long workouts.",
    "Repartir el volumen en más días evita entrenamientos demasiado largos.",
  ],
  "A divisão segue os dias que você tem disponíveis.": [
    "The split follows the days you have available.",
    "La división se adapta a los días que tienes disponibles.",
  ],
  "Carga e repetições": ["Load and reps", "Carga y repeticiones"],
  "Força pede carga alta; hipertrofia acontece numa faixa ampla.": [
    "Strength calls for heavy loads; hypertrophy happens across a wide range.",
    "La fuerza requiere cargas altas; la hipertrofia ocurre en un rango amplio.",
  ],
  "As repetições são escolhidas em função do seu objetivo.": [
    "Reps are chosen based on your goal.",
    "Las repeticiones se eligen según tu objetivo.",
  ],
  "Esforço (Fácil, Ideal, Difícil)": [
    "Effort (Easy, Just right, Hard)",
    "Esfuerzo (Fácil, Ideal, Difícil)",
  ],
  "Repetições na reserva ajudam a avaliar a série.": [
    "Reps in reserve help you rate each set.",
    "Las repeticiones en reserva ayudan a evaluar la serie.",
  ],
  "Após cada exercício, diga quantas repetições ainda conseguiria fazer.": [
    "After each exercise, tell us how many more reps you could have done.",
    "Después de cada ejercicio, indica cuántas repeticiones más podrías haber hecho.",
  ],
  "Sem ir à falha toda série": [
    "No need to train to failure every set",
    "Sin llegar al fallo en cada serie",
  ],
  "Ir até a falha não é requisito para ganho de massa.": [
    "Training to failure isn't required to build muscle.",
    "Llegar al fallo no es un requisito para ganar masa muscular.",
  ],
  "Começamos com margem para você ajustar a carga com controle.": [
    "We start with some margin so you can adjust the load with control.",
    "Empezamos con margen para que ajustes la carga con control.",
  ],
  Proteína: ["Protein", "Proteína"],
  "A ingestão de proteína influencia o ganho de massa magra.": [
    "Protein intake influences lean mass gains.",
    "La ingesta de proteína influye en la ganancia de masa magra.",
  ],
  "O estudo é uma referência geral, não uma prescrição individual.": [
    "This study is a general reference, not an individual prescription.",
    "El estudio es una referencia general, no una prescripción individual.",
  ],
};

export function contentText(locale: Locale, source: string): string {
  if (locale === "pt-BR" || !Object.hasOwn(texts, source)) return source;
  return texts[source]?.[locale === "en" ? 0 : 1] ?? source;
}

/** Generated plan names join split focuses with " / ". */
export function planName(locale: Locale, source: string): string {
  return source
    .split(" / ")
    .map((part) => contentText(locale, part))
    .join(" / ");
}
