import type { OnboardingInput } from "@rigor/shared-types";
import { api } from "../../../lib/api";
import { onboarding } from "../store";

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
/** The sign-up screen shows the terms and privacy links before login; record that acceptance once signed in. */
async function recordAccountConsents() {
  if (
    !process.env.EXPO_PUBLIC_TERMS_URL ||
    !process.env.EXPO_PUBLIC_PRIVACY_URL
  )
    return;
  for (const purpose of ["terms", "privacy"] as const) {
    const result = await api.v1.me.consents.post({
      purpose,
      granted: true,
      version: "v1",
    });
    if (result.error)
      throw new Error("Não deu para registrar o aceite dos termos.");
  }
}
export class ClaimConflict extends Error {}
export async function recoverProgram(
  anonymousAccessToken?: string,
  strategy?: "keep_existing" | "use_new",
) {
  await recordAccountConsents();
  if (anonymousAccessToken) {
    const result = await api.v1.auth.claim.post({
      anonymousAccessToken,
      strategy,
    });
    if (!result.error && result.data && !("error" in result.data))
      return result.data;
    const value: unknown = result.error?.value;
    const code =
      typeof value === "object" &&
      value &&
      "error" in value &&
      typeof value.error === "object" &&
      value.error &&
      "code" in value.error
        ? value.error.code
        : undefined;
    if (code === "AUTH_CLAIM_CONFLICT") throw new ClaimConflict();
    if (code === "TRAINING_IN_PROGRESS")
      throw new Error(
        "Finalize o treino em andamento antes de trocar de plano.",
      );
    if (result.status !== 409)
      throw new Error("Não deu para transferir o plano.");
  }
  const result = await api.v1.program.get();
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Não deu para carregar o plano.");
  return result.data.program;
}

/** Saves the diet answered in onboarding once the person has an account. */
export async function savePendingDiet() {
  const diet = onboarding.getState().pendingDiet;
  if (!diet?.consent) return;
  const { consent: _consent, ...preferences } = diet;
  const result = await api.v1.nutrition.profile.post({
    ...preferences,
    consent: "v1",
  });
  if (result.error) throw new Error("Não deu para salvar a alimentação.");
  onboarding.setState({ pendingDiet: undefined });
}
