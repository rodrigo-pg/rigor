const genericGyms = new Set([
  "academia",
  "minha academia",
  "em casa",
  "casa",
  "home",
  "gym",
  "condominio",
  "academia do predio",
  "academia do condominio",
  "at home",
  "my gym",
  "mi gimnasio",
  "gimnasio",
  "en casa",
]);

/**
 * Key used to suggest groups from the same gym. Generic names return null so
 * unrelated people are not matched just because they kept a default name.
 */
export function gymKey(name: string) {
  const key = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return key.length >= 4 && !genericGyms.has(key) ? key : null;
}

export const challengeMetrics = ["sessions", "volume_kg", "prs"] as const;
export type ChallengeMetric = (typeof challengeMetrics)[number];

/** Session and PR goals are whole counts; volume goals are kilograms. */
export function validChallengeTarget(metric: ChallengeMetric, target: number) {
  const limit =
    metric === "volume_kg" ? 10_000_000 : metric === "prs" ? 300 : 30;
  return Number.isInteger(target) && target > 0 && target <= limit;
}

export function challengeAmount(metric: ChallengeMetric, value: number) {
  const amount = value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (metric === "volume_kg") return `${amount} kg`;
  if (metric === "prs")
    return `${amount} ${value === 1 ? "recorde" : "recordes"}`;
  return `${amount} ${value === 1 ? "treino" : "treinos"}`;
}

export function challengeScore(
  metric: ChallengeMetric,
  entries: readonly { volumeKg: number; prs: number }[],
) {
  if (metric === "sessions") return entries.length;
  const total = entries.reduce(
    (sum, entry) => sum + (metric === "prs" ? entry.prs : entry.volumeKg),
    0,
  );
  return Math.round(total * 10) / 10;
}

/**
 * Winners when a challenge closes: the top score, if it reaches the target.
 * Ties share the win.
 */
export function challengeWinners(
  ranking: readonly { userId: string; total: number }[],
  target: number,
) {
  const top = Math.max(0, ...ranking.map((item) => item.total));
  return top >= target && top > 0
    ? ranking.filter((item) => item.total === top).map((item) => item.userId)
    : [];
}
