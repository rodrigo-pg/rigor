import type { OnboardingInput } from "@rigor/shared-types";
import { api } from "../../../lib/api";

export async function submitOnboarding(
  profile: OnboardingInput,
  consent?: "v1",
) {
  const result = await api.v1.onboarding.post({
    ...profile,
    healthConsent: consent,
  });
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Não deu para gerar o plano.");
  return result.data;
}
export async function recoverProgram(anonymousAccessToken?: string) {
  if (anonymousAccessToken) {
    const result = await api.v1.auth.claim.post({ anonymousAccessToken });
    if (!result.error && result.data && !("error" in result.data))
      return result.data;
    if (result.status !== 409)
      throw new Error("Não deu para transferir o plano.");
  }
  const result = await api.v1.program.get();
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Não deu para carregar o plano.");
  return result.data.program;
}
