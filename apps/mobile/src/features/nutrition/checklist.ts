import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { storage } from "../../lib/storage";

type Local = {
  plans: Record<string, { training: boolean; variants: number[] }>;
  picked: Record<string, string[]>;
};
export const checklist = create<Local>()(
  persist<Local>(() => ({ plans: {}, picked: {} }), {
    name: "rigor-meal-plans-v1",
    storage: createJSONStorage(() => storage),
  }),
);
