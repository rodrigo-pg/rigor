import { gymEquipment, plateSizes } from "@rigor/domain";
import { defaultModalities } from "@rigor/domain/hybrid";
import type { Mode } from "@rigor/domain/nutrition";
import type { GymPreset, OnboardingInput, Program } from "@rigor/shared-types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { storage } from "../../lib/storage";

export const steps = [
  "objetivo",
  "experiencia",
  "sobre-voce",
  "rotina",
  "modalidades",
  "academia",
  "dieta",
  "ritmo",
  "preferencias",
] as const;
export type Step = (typeof steps)[number];
/** Optional nutrition steps (skippable as a group). */
export const dietSteps: readonly Step[] = ["dieta", "ritmo", "preferencias"];
/** Diet answers from onboarding; saved to the account once it exists. */
export type DietDraft = {
  mode: Mode;
  /** kg per week for deficit/surplus (see domain `paces`). */
  pace?: number;
  meals: number;
  restrictions: string[];
  styles: string[];
  consent: boolean;
};
export const defaultMode = (goal?: OnboardingInput["goal"]): Mode =>
  goal === "fat_loss"
    ? "deficit"
    : goal === "hypertrophy"
      ? "surplus"
      : "maintain";
type Draft = Omit<
  OnboardingInput,
  "age" | "heightCm" | "weightKg" | "goal" | "experience" | "sex"
> &
  Partial<Pick<OnboardingInput, "goal" | "experience" | "sex">> & {
    age: string;
    heightCm: string;
    weightKg: string;
    daysPerWeek: number;
    healthConsent?: boolean;
    /** null = skipped; undefined = not answered yet. */
    diet?: DietDraft | null;
  };
const initial: Draft = {
  age: "",
  heightCm: "",
  weightKg: "",
  daysPerWeek: 4,
  days: [1, 2, 4, 5],
  durationMin: 60,
  gymName: "",
  preset: "full",
  equipment: gymEquipment.full,
  plates: plateSizes,
  injuries: [],
  lifts: {},
  modalities: defaultModalities(),
  priority: "strength",
  cardio: "run",
};
type State = {
  draft: Draft;
  step: number;
  program?: Program;
  profile?: OnboardingInput;
  ready: boolean;
  preview: boolean;
  started: boolean;
  /** Diet preferences waiting for an account to be saved. */
  pendingDiet?: DietDraft;
  /** When the current plan was generated on this device (ISO). */
  planStartedAt?: string;
  /** Subscribed in onboarding and still needs to create the account. */
  pendingSubscription?: boolean;
  patch: (change: Partial<Draft>) => void;
  preset: (value: GymPreset) => void;
  mark: (index: number) => void;
  finish: (program: Program, profile: OnboardingInput) => void;
};
export const onboarding = create<State>()(
  persist(
    (set) => ({
      draft: initial,
      step: 0,
      ready: false,
      started: false,
      preview: false,
      patch: (change) =>
        set((state) => ({ draft: { ...state.draft, ...change } })),
      preset: (preset) =>
        set((state) => ({
          draft: {
            ...state.draft,
            preset,
            equipment: gymEquipment[preset],
            plates: preset === "full" ? plateSizes : [],
          },
        })),
      mark: (step) => set({ step }),
      finish: (program, profile) =>
        set({ program, profile, planStartedAt: new Date().toISOString() }),
    }),
    {
      name: "rigor-onboarding-v1",
      storage: createJSONStorage(() => storage),
      partialize: ({
        draft,
        step,
        program,
        profile,
        preview,
        started,
        pendingDiet,
        planStartedAt,
        pendingSubscription,
      }) => ({
        draft,
        step,
        program,
        profile,
        preview,
        started,
        pendingDiet,
        planStartedAt,
        pendingSubscription,
      }),
      onRehydrateStorage: () => () => {
        queueMicrotask(() => onboarding.setState({ ready: true }));
      },
    },
  ),
);
export function resetOnboarding() {
  onboarding.setState({
    draft: initial,
    step: 0,
    started: false,
    preview: false,
    program: undefined,
    profile: undefined,
    pendingDiet: undefined,
    planStartedAt: undefined,
    pendingSubscription: undefined,
  });
}
export const decimal = (value: string) =>
  value.trim() ? Number(value.replace(",", ".")) : NaN;

/** The onboarding answers as a profile, or null while something is missing. */
export function draftProfile(draft: Draft): OnboardingInput | null {
  const {
    goal,
    experience,
    sex,
    daysPerWeek: _daysPerWeek,
    healthConsent: _healthConsent,
    diet: _diet,
    ...rest
  } = draft;
  if (!goal || !experience || !sex) return null;
  return {
    ...rest,
    goal,
    experience,
    sex,
    age: decimal(draft.age),
    heightCm: decimal(draft.heightCm),
    weightKg: decimal(draft.weightKg),
  };
}
