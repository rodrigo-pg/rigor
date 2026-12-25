import {
  availablePaces,
  defaultPace,
  type Mode,
  nutritionTargets,
} from "@rigor/domain/nutrition";
import { format } from "@rigor/i18n";
import type { OnboardingInput } from "@rigor/shared-types";
import { copy, locale } from "../../../lib/i18n";
import { Card, Option, Text } from "../../../ui";
import { nutritionNumber } from "../presentation";

const setup = copy.foodSetup;
const kgFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  .format;
type Person = Pick<
  OnboardingInput,
  "age" | "sex" | "heightCm" | "weightKg" | "durationMin"
>;

/** Weekly pace options for losing or gaining weight. */
export function PacePicker({
  mode,
  weightKg,
  value,
  onChange,
}: {
  mode: Exclude<Mode, "maintain">;
  weightKg: number;
  value: number | undefined;
  onChange: (pace: number) => void;
}) {
  const options = availablePaces(mode, weightKg);
  const selected = value ?? defaultPace[mode];
  return (
    <>
      {options.map((pace) => {
        const label =
          setup.paceLabels[String(pace) as keyof typeof setup.paceLabels];
        return (
          <Option
            key={pace}
            title={format(setup.pace, {
              kg: `${mode === "deficit" ? "−" : "+"}${kgFormat(pace)}`,
            })}
            description={
              pace === defaultPace[mode]
                ? `${label} · ${setup.paceRecommended}`
                : label
            }
            selected={selected === pace}
            onPress={() => onChange(pace)}
          />
        );
      })}
      {mode === "deficit" && (
        <Text size={12} tone="muted">
          {setup.paceLimit}
        </Text>
      )}
    </>
  );
}
/**
 * Daily calories versus maintenance for the chosen pace, and a note when the
 * safety floor keeps the real pace below the chosen one.
 */
export function PaceSummary({
  person,
  mode,
  pace,
}: {
  person: Person;
  mode: Exclude<Mode, "maintain">;
  pace: number;
}) {
  const goal = nutritionTargets(person, { mode, pace });
  const keep = nutritionTargets(person, "maintain");
  if (!goal || !keep) return null;
  const difference = goal.rest.kcal - keep.rest.kcal;
  const capped = Math.abs(goal.weeklyKg) < pace - 0.05;
  return (
    <Card tone="iceSurface">
      <Text size={13}>
        {format(setup.paceKcal, {
          kcal: `${difference > 0 ? "+" : "−"}${nutritionNumber(Math.abs(difference))}`,
        })}
      </Text>
      <Text size={13} tone="muted">
        {format(setup.restEnergy, { kcal: nutritionNumber(goal.rest.kcal) })}
      </Text>
      {capped && (
        <Text size={13} tone="warning">
          {format(setup.paceCapped, { kg: kgFormat(Math.abs(goal.weeklyKg)) })}
        </Text>
      )}
    </Card>
  );
}
