import { makeProgram } from "@rigor/domain";
import type { OnboardingInput } from "@rigor/shared-types";
import { useMutation } from "@tanstack/react-query";
import { track } from "../../../lib/analytics";
import { reportFailure } from "../../../lib/sentry";
import { backendEnabled, supabase } from "../../../lib/supabase";

export function useStartOnboarding() {
  return useMutation({
    onError: (error) => {
      reportFailure("start_anonymous", error);
    },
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
      const program = backendEnabled
        ? await (await import("./remote")).submitOnboarding(profile, consent)
        : makeProgram(profile);
      track("program_generated", { days: profile.days.length });
      return program;
    },
  });
}
