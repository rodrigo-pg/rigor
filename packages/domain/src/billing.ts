const southAmerica = new Set("AR BO BR CL CO EC GY PY PE SR UY VE".split(" "));
const alpha3: Record<string, string> = {
  ARG: "AR",
  BOL: "BO",
  BRA: "BR",
  CHL: "CL",
  COL: "CO",
  ECU: "EC",
  GUY: "GY",
  PRY: "PY",
  PER: "PE",
  SUR: "SR",
  URY: "UY",
  VEN: "VE",
};
export function normalizeCountry(value: string) {
  const key = value.trim().toUpperCase();
  return alpha3[key] ?? (/^[A-Z]{2}$/.test(key) ? key : undefined);
}
export function freeQuota(region: string | null, used: number) {
  const limit = southAmerica.has(region ?? "") ? 5 : 3;
  return { limit, used, remaining: Math.max(0, limit - used) };
}
