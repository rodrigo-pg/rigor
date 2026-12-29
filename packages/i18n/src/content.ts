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
  "Abdômen e core": ["Abs and core", "Abdomen y core"],
  "Cada grupo muscular, inclusive o core, responde bem a 2 ou 3 treinos por semana.":
    [
      "Every muscle group, core included, responds well to 2 or 3 sessions a week.",
      "Cada grupo muscular, incluido el core, responde bien a 2 o 3 entrenamientos por semana.",
    ],
  "Todo plano inclui um exercício de abdômen em dois dias da semana.": [
    "Every plan includes an ab exercise on two days of the week.",
    "Todo plan incluye un ejercicio de abdomen en dos días de la semana.",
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
  // Hybrid training
  Calistenia: ["Calisthenics", "Calistenia"],
  Musculação: ["Strength training", "Pesas"],
  Cardio: ["Cardio", "Cardio"],
  Mobilidade: ["Mobility", "Movilidad"],
  "Cardio leve": ["Easy cardio", "Cardio suave"],
  "Cardio intervalado": ["Interval cardio", "Cardio por intervalos"],
  "Musculação e cardio juntos": [
    "Lifting and cardio together",
    "Pesas y cardio juntos",
  ],
  "Combinar os dois não atrapalha o ganho de massa nem a força máxima; a força explosiva sofre mais quando os dois ficam na mesma sessão.":
    [
      "Combining both doesn't hurt muscle growth or maximal strength; explosive strength suffers more when both are in the same session.",
      "Combinar ambos no perjudica la ganancia de masa ni la fuerza máxima; la fuerza explosiva sufre más cuando ambos van en la misma sesión.",
    ],
  "Quem escolhe cardio continua com dias de força completos; o cardio pesado fica longe dos treinos de perna.":
    [
      "If you choose cardio you keep full strength days; hard cardio stays away from leg workouts.",
      "Si eliges cardio mantienes días de fuerza completos; el cardio intenso queda lejos de los entrenos de pierna.",
    ],
  "Tipo de cardio": ["Type of cardio", "Tipo de cardio"],
  "A corrida interfere mais que a bicicleta, e a interferência cresce com a frequência e a duração do cardio.":
    [
      "Running interferes more than cycling, and interference grows with cardio frequency and duration.",
      "Correr interfiere más que la bicicleta, y la interferencia crece con la frecuencia y la duración del cardio.",
    ],
  "Ajustamos a quantidade de cardio pela sua prioridade e evitamos cardio depois do treino de perna.":
    [
      "We set the amount of cardio by your priority and avoid cardio after leg workouts.",
      "Ajustamos la cantidad de cardio según tu prioridad y evitamos cardio después del entreno de pierna.",
    ],
  "Ordem na mesma sessão": [
    "Order within a session",
    "Orden en la misma sesión",
  ],
  "Fazer a musculação antes do cardio favorece a força de membros inferiores.":
    [
      "Lifting before cardio favors lower-body strength.",
      "Hacer pesas antes del cardio favorece la fuerza del tren inferior.",
    ],
  "Quando o cardio entra no mesmo dia, ele vem depois da musculação.": [
    "When cardio is on the same day, it comes after lifting.",
    "Cuando el cardio va el mismo día, viene después de las pesas.",
  ],
  "Cardio 80/20": ["80/20 cardio", "Cardio 80/20"],
  "Atletas de resistência fazem cerca de 80% do volume em intensidade leve e 20% em alta.":
    [
      "Endurance athletes do about 80% of their volume at low intensity and 20% at high intensity.",
      "Los atletas de resistencia hacen cerca del 80% del volumen a baja intensidad y el 20% a alta.",
    ],
  "A maior parte do seu cardio é leve (dá para conversar) e no máximo uma sessão por semana é intervalada.":
    [
      "Most of your cardio is easy (you can hold a conversation) and at most one session a week is intervals.",
      "La mayor parte de tu cardio es suave (puedes conversar) y como máximo una sesión por semana es por intervalos.",
    ],
  "Quanto se mexer por semana": [
    "How much to move each week",
    "Cuánto moverse por semana",
  ],
  "A OMS recomenda 150 a 300 minutos de atividade moderada por semana e força em pelo menos 2 dias.":
    [
      "The WHO recommends 150 to 300 minutes of moderate activity a week and strength work on at least 2 days.",
      "La OMS recomienda de 150 a 300 minutos de actividad moderada por semana y fuerza al menos 2 días.",
    ],
  "Mesmo com foco em cardio, o plano mantém dois dias de força quando você escolhe musculação.":
    [
      "Even with a cardio focus, the plan keeps two strength days when you choose lifting.",
      "Aun con foco en cardio, el plan mantiene dos días de fuerza cuando eliges pesas.",
    ],
  "Alongamento e mobilidade": [
    "Stretching and mobility",
    "Estiramiento y movilidad",
  ],
  "Alongar 2 a 3 vezes por semana, segurando de 10 a 30 segundos, melhora a amplitude de movimento.":
    [
      "Stretching 2 to 3 times a week, holding 10 to 30 seconds, improves range of motion.",
      "Estirar de 2 a 3 veces por semana, manteniendo de 10 a 30 segundos, mejora la amplitud de movimiento.",
    ],
  "A mobilidade entra no fim dos treinos, com posições de 20 a 30 segundos.": [
    "Mobility comes at the end of workouts, with 20 to 30 second holds.",
    "La movilidad va al final de los entrenos, con posiciones de 20 a 30 segundos.",
  ],
  "Intervalo entre treinos": [
    "Time between sessions",
    "Intervalo entre entrenos",
  ],
  "Separar musculação e cardio por algumas horas ou dias reduz a interferência na força.":
    [
      "Separating lifting and cardio by a few hours or days reduces the interference with strength.",
      "Separar pesas y cardio por algunas horas o días reduce la interferencia en la fuerza.",
    ],
  "Quando dá, o cardio intenso fica em dia separado da musculação.": [
    "When possible, hard cardio goes on a different day from lifting.",
    "Cuando es posible, el cardio intenso va en un día distinto de las pesas.",
  ],
  "Intervalado ou contínuo": ["Intervals or steady", "Intervalos o continuo"],
  "Para perder gordura, treino intervalado e contínuo dão resultados parecidos.":
    [
      "For fat loss, interval and steady training give similar results.",
      "Para perder grasa, el entreno por intervalos y el continuo dan resultados parecidos.",
    ],
  "Usamos os dois: a maior parte leve e contínua, com um intervalado por semana.":
    [
      "We use both: mostly easy and steady, with one interval session a week.",
      "Usamos ambos: la mayor parte suave y continua, con una sesión por intervalos a la semana.",
    ],
  "Alongar antes de treinar": [
    "Stretching before training",
    "Estirar antes de entrenar",
  ],
  "Alongamentos estáticos longos logo antes do treino reduzem um pouco a força; aquecimento dinâmico não tem esse efeito.":
    [
      "Long static stretches right before training slightly reduce strength; a dynamic warm-up doesn't.",
      "Los estiramientos estáticos largos justo antes de entrenar reducen un poco la fuerza; el calentamiento dinámico no.",
    ],
  "A mobilidade fica para o fim do treino, não antes das séries pesadas.": [
    "Mobility comes at the end of the workout, not before heavy sets.",
    "La movilidad va al final del entreno, no antes de las series pesadas.",
  ],
  "Musculação e mobilidade": ["Lifting and mobility", "Pesas y movilidad"],
  "Musculação com amplitude completa melhora a mobilidade tanto quanto alongar.":
    [
      "Full range of motion lifting improves mobility as much as stretching.",
      "Las pesas con amplitud completa mejoran la movilidad tanto como estirar.",
    ],
  "Os exercícios usam amplitude completa; a mobilidade complementa nos pontos mais rígidos.":
    [
      "Exercises use full range of motion; mobility work covers the stiffest spots.",
      "Los ejercicios usan amplitud completa; la movilidad complementa los puntos más rígidos.",
    ],
  "Progressão na calistenia": [
    "Calisthenics progression",
    "Progresión en calistenia",
  ],
  "Flexões com variações progressivamente mais difíceis geram ganhos de força parecidos com o supino.":
    [
      "Push-ups with progressively harder variations build strength similar to the bench press.",
      "Las flexiones con variaciones cada vez más difíciles generan ganancias de fuerza parecidas al press de banca.",
    ],
  "Quando você domina uma variação, o plano passa para a próxima mais difícil.":
    [
      "When you master a variation, the plan moves you to the next, harder one.",
      "Cuando dominas una variación, el plan pasa a la siguiente, más difícil.",
    ],
  Creatina: ["Creatine", "Creatina"],
  "A creatina monoidratada, com treino de força, aumenta força e massa magra e é segura em adultos saudáveis.":
    [
      "Creatine monohydrate, combined with strength training, increases strength and lean mass and is safe in healthy adults.",
      "La creatina monohidrato, con entreno de fuerza, aumenta la fuerza y la masa magra y es segura en adultos sanos.",
    ],
  "O catálogo de suplementos mostra a evidência; a dose é sempre informada por você ou por um profissional.":
    [
      "The supplement catalog shows the evidence; the dose always comes from you or a professional.",
      "El catálogo de suplementos muestra la evidencia; la dosis siempre la indicas tú o un profesional.",
    ],
  Cafeína: ["Caffeine", "Cafeína"],
  "Doses moderadas de cafeína antes do treino melhoram o desempenho em vários tipos de exercício.":
    [
      "Moderate doses of caffeine before training improve performance across many types of exercise.",
      "Dosis moderadas de cafeína antes de entrenar mejoran el rendimiento en muchos tipos de ejercicio.",
    ],
  "O app não prescreve: mostra a faixa estudada e lembra de conversar com um profissional.":
    [
      "The app doesn't prescribe: it shows the studied range and reminds you to talk to a professional.",
      "La app no prescribe: muestra el rango estudiado y recuerda hablar con un profesional.",
    ],
};

export function contentText(locale: Locale, source: string): string {
  if (locale === "pt-BR" || !Object.hasOwn(texts, source)) return source;
  return texts[source]?.[locale === "en" ? 0 : 1] ?? source;
}

/**
 * Generated plan names join split focuses with " / " and extra modalities
 * with " + " (e.g. "Superior / Inferior + Cardio").
 */
export function planName(locale: Locale, source: string): string {
  return source
    .split(" + ")
    .map((group) =>
      group
        .split(" / ")
        .map((part) => contentText(locale, part))
        .join(" / "),
    )
    .join(" + ");
}
