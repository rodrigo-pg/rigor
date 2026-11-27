import { gymEquipment, plateSizes } from "@rigor/domain";
import type { GymPreset, OnboardingInput, Program } from "@rigor/shared-types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { storage } from "../../lib/storage";

export const steps = [
  "objetivo",
  "experiencia",
  "sobre-voce",
  "rotina",
  "academia",
  "equipamentos",
  "lesoes",
  "cargas",
  "saude",
] as const;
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
};
type State = {
  draft: Draft;
  step: number;
  program?: Program;
  profile?: OnboardingInput;
  ready: boolean;
  preview: boolean;
  started: boolean;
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
      finish: (program, profile) => set({ program, profile }),
    }),
    {
      name: "rigor-onboarding-v1",
      storage: createJSONStorage(() => storage),
      partialize: ({ draft, step, program, profile, preview, started }) => ({
        draft,
        step,
        program,
        profile,
        preview,
        started,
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
  });
}
export const decimal = (value: string) =>
  value.trim() ? Number(value.replace(",", ".")) : NaN;
