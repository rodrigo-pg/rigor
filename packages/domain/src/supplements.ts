/**
 * Supplement tracking. The app never prescribes: the catalog is educational
 * (evidence summaries, shown only to adults) and the person enters their own
 * dose and time. Prescription belongs to a dietitian or physician.
 */
export const supplementCatalog = [
  { id: "creatine", evidence: "strong" },
  { id: "caffeine", evidence: "strong" },
  { id: "protein", evidence: "convenience" },
  { id: "vitamin-d", evidence: "lab" },
  { id: "iron", evidence: "lab" },
  { id: "b12", evidence: "lab" },
  { id: "omega-3", evidence: "limited" },
  { id: "multivitamin", evidence: "limited" },
] as const;
export type CatalogId = (typeof supplementCatalog)[number]["id"];
export const supplementUnits = [
  "g",
  "mg",
  "mcg",
  "UI",
  "caps",
  "ml",
  "dose",
] as const;
export type SupplementUnit = (typeof supplementUnits)[number];
export const supplementLimits = {
  items: 20,
  name: 60,
  dose: { min: 0.01, max: 10000 },
} as const;
export type Supplement = {
  id: string;
  name: string;
  dose: number;
  unit: SupplementUnit;
  /** Local hour (0–23) for the daily push; undefined = no reminder. */
  reminderHour?: number;
  catalogId?: CatalogId;
};
/** Catalog with evidence summaries only for adults (18+). */
export const catalogFor = (age: number | undefined) =>
  age !== undefined && age >= 18 ? supplementCatalog : [];
export function validSupplement(item: Omit<Supplement, "id">) {
  const name = item.name.trim();
  return (
    name.length > 0 &&
    name.length <= supplementLimits.name &&
    Number.isFinite(item.dose) &&
    item.dose >= supplementLimits.dose.min &&
    item.dose <= supplementLimits.dose.max &&
    supplementUnits.includes(item.unit) &&
    (item.reminderHour === undefined ||
      (Number.isInteger(item.reminderHour) &&
        item.reminderHour >= 0 &&
        item.reminderHour <= 23))
  );
}
/** Supplements whose reminder is at this hour and not taken yet today. */
export function supplementsDue(
  items: readonly Pick<Supplement, "id" | "reminderHour">[],
  taken: ReadonlySet<string>,
  hour: number,
) {
  return items.filter(
    (item) => item.reminderHour === hour && !taken.has(item.id),
  );
}
