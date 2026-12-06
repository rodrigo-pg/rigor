import * as Apple from "expo-apple-authentication";
import {
  CryptoDigestAlgorithm,
  digestStringAsync,
  randomUUID,
} from "expo-crypto";
import { Platform } from "react-native";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
export const googleAvailable = Boolean(
  webClientId &&
    (Platform.OS === "android" || (Platform.OS === "ios" && iosClientId)),
);
export function appleAvailable() {
  return Platform.OS === "ios"
    ? Apple.isAvailableAsync().catch(() => false)
    : Promise.resolve(false);
}
export async function signInNative(provider: "apple" | "google") {
  if (!supabase) throw new Error("Autenticação não configurada.");
  if (provider === "apple") {
    if (!(await appleAvailable())) return false;
    const nonce = randomUUID();
    const result = await Apple.signInAsync({
      requestedScopes: [
        Apple.AppleAuthenticationScope.FULL_NAME,
        Apple.AppleAuthenticationScope.EMAIL,
      ],
      nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce),
    }).catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error &&
        "code" in error &&
        error.code === "ERR_REQUEST_CANCELED"
      )
        return null;
      throw error;
    });
    if (!result) return false;
    if (!result.identityToken)
      throw new Error("A Apple não retornou a credencial.");
    const session = await supabase.auth.signInWithIdToken({
      provider,
      token: result.identityToken,
      nonce,
    });
    if (session.error) throw session.error;
    if (result.authorizationCode) {
      const name = [result.fullName?.givenName, result.fullName?.familyName]
        .filter(Boolean)
        .join(" ");
      const registered = await api.v1.auth.apple.credential.post({
        authorizationCode: result.authorizationCode,
        fullName: name || undefined,
      });
      if (registered.error) {
        const body = registered.error.value as
          | { error?: { code?: unknown } }
          | undefined;
        const failure = new Error("Apple credential not stored");
        failure.name = `api_${registered.error.status}_${String(body?.error?.code ?? "")}`;
        throw failure;
      }
    }
    return true;
  }
  if (!googleAvailable) return false;
  const { GoogleSignin, isSuccessResponse } = await import(
    "@react-native-google-signin/google-signin"
  );
  GoogleSignin.configure({ webClientId, iosClientId });
  if (Platform.OS === "android")
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (!isSuccessResponse(result)) return false;
  if (!result.data.idToken)
    throw new Error("O Google não retornou a credencial.");
  const session = await supabase.auth.signInWithIdToken({
    provider,
    token: result.data.idToken,
  });
  if (session.error) throw session.error;
  return true;
}
