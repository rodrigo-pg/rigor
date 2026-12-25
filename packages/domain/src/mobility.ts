/**
 * Static stretches and mobility drills (ACSM: 2–3×/week, 10–30 s holds;
 * Garber et al., 2011). Held after training, never as long static holds
 * right before heavy lifting (Behm et al., 2016).
 */
export type MobilityItem = {
  id: string;
  name: string;
  area: "lower" | "upper" | "spine";
  holdSec: number;
  sides: 1 | 2;
  steps: string[];
};
export const mobilityLibrary: MobilityItem[] = [
  {
    id: "hip-flexor-stretch",
    name: "Alongamento do flexor do quadril",
    area: "lower",
    holdSec: 30,
    sides: 2,
    steps: [
      "Ajoelhe com um pé à frente e contraia o glúteo da perna de trás.",
      "Leve o quadril à frente sem arquear a lombar.",
    ],
  },
  {
    id: "hamstring-stretch",
    name: "Alongamento de posteriores",
    area: "lower",
    holdSec: 30,
    sides: 2,
    steps: [
      "Apoie o calcanhar num degrau baixo com o joelho quase estendido.",
      "Incline o tronco à frente com a coluna reta.",
    ],
  },
  {
    id: "calf-stretch",
    name: "Alongamento de panturrilha na parede",
    area: "lower",
    holdSec: 30,
    sides: 2,
    steps: [
      "Apoie as mãos na parede com uma perna estendida atrás.",
      "Mantenha o calcanhar no chão e leve o joelho da frente à parede.",
    ],
  },
  {
    id: "figure-four",
    name: "Alongamento de glúteo (figura 4)",
    area: "lower",
    holdSec: 30,
    sides: 2,
    steps: [
      "Deitado, cruze o tornozelo sobre o joelho oposto.",
      "Puxe a coxa de baixo em direção ao peito.",
    ],
  },
  {
    id: "deep-squat-hold",
    name: "Agachamento profundo sustentado",
    area: "lower",
    holdSec: 30,
    sides: 1,
    steps: [
      "Desça no agachamento mais fundo que conseguir com os calcanhares no chão.",
      "Use os cotovelos para abrir os joelhos e respire devagar.",
    ],
  },
  {
    id: "quad-stretch",
    name: "Alongamento de quadríceps em pé",
    area: "lower",
    holdSec: 30,
    sides: 2,
    steps: [
      "Em pé, segure o tornozelo atrás do corpo.",
      "Joelhos juntos e quadril levemente à frente.",
    ],
  },
  {
    id: "doorway-chest",
    name: "Alongamento de peitoral na porta",
    area: "upper",
    holdSec: 30,
    sides: 2,
    steps: [
      "Apoie o antebraço no batente com o cotovelo na altura do ombro.",
      "Gire o tronco para o lado oposto até sentir o peito.",
    ],
  },
  {
    id: "lat-stretch",
    name: "Alongamento de dorsal",
    area: "upper",
    holdSec: 30,
    sides: 2,
    steps: [
      "Segure um apoio na altura do quadril e leve o quadril para trás.",
      "Deixe o braço estendido e a costela descer.",
    ],
  },
  {
    id: "cross-body-shoulder",
    name: "Alongamento de ombro cruzado",
    area: "upper",
    holdSec: 20,
    sides: 2,
    steps: ["Cruze o braço à frente do peito e puxe com a outra mão."],
  },
  {
    id: "triceps-stretch",
    name: "Alongamento de tríceps",
    area: "upper",
    holdSec: 20,
    sides: 2,
    steps: [
      "Leve a mão às costas por cima do ombro.",
      "Empurre o cotovelo para baixo com a outra mão.",
    ],
  },
  {
    id: "thoracic-rotation",
    name: "Rotação torácica no chão",
    area: "spine",
    holdSec: 20,
    sides: 2,
    steps: [
      "Deitado de lado, joelhos dobrados e braços à frente.",
      "Abra o braço de cima até o outro lado, acompanhando com o olhar.",
    ],
  },
  {
    id: "cat-cow",
    name: "Gato e vaca",
    area: "spine",
    holdSec: 30,
    sides: 1,
    steps: [
      "Em quatro apoios, alterne arredondar e estender a coluna devagar.",
    ],
  },
  {
    id: "childs-pose",
    name: "Postura da criança",
    area: "spine",
    holdSec: 30,
    sides: 1,
    steps: [
      "Sente nos calcanhares e leve os braços à frente no chão.",
      "Solte o peso e respire fundo.",
    ],
  },
];
/** Seconds one item takes, including the switch between sides. */
export const itemSeconds = (item: MobilityItem) =>
  item.holdSec * item.sides + 15;
/**
 * Picks items for a routine, favoring the areas the day trained, until the
 * minutes are filled. Deterministic: same focus and minutes → same routine.
 */
export function mobilityRoutine(
  areas: readonly MobilityItem["area"][],
  minutes: number,
) {
  const order = [
    ...areas.flatMap((area) =>
      mobilityLibrary.filter((item) => item.area === area),
    ),
    ...mobilityLibrary.filter((item) => !areas.includes(item.area)),
  ];
  const picked: string[] = [];
  let seconds = 0;
  for (const item of order) {
    if (seconds + itemSeconds(item) > minutes * 60) continue;
    picked.push(item.id);
    seconds += itemSeconds(item);
  }
  return picked;
}
