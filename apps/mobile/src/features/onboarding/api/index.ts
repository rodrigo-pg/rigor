import { makeProgram } from "@rigor/domain";
import type { OnboardingInput } from "@rigor/shared-types";
import { useMutation } from "@tanstack/react-query";
import { backendEnabled, supabase } from "../../../lib/supabase";

export function useStartOnboarding() {
  return useMutation({
    mutationFn: async () => {
      if (!backendEnabled || !supabase) return;
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (data.session) return;
      const result = await supabase.auth.signInAnonymously();
      if (result.error) throw result.error;
    },
  });
}
export function useGenerateProgram() {
  return useMutation({
    mutationFn: async ({
      profile,
      consent,
    }: {
      profile: OnboardingInput;
      consent?: "v1";
    }) => {
      if (!backendEnabled) return makeProgram(profile);
      const { submitOnboarding } = await import("./remote");
      return submitOnboarding(profile, consent);
    },
  });
}
