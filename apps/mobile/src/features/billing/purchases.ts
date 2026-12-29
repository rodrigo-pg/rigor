import { getLocales } from "expo-localization";
import { Platform } from "react-native";
import Purchases from "react-native-purchases";
import { supabase } from "../../lib/supabase";

const key =
  Platform.OS === "ios"
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : Platform.OS === "android"
      ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
      : undefined;
export const purchasesAvailable = Boolean(key && supabase);
let initialization: Promise<void> = Promise.resolve();
/**
 * Configures RevenueCat. A registered person always runs under the account id.
 * With `allowAnonymous`, a visitor without an account uses RevenueCat's own
 * anonymous id (onboarding: see prices and subscribe before signing up); the
 * logIn after sign-up merges that purchase into the account.
 */
export async function preparePurchases({ allowAnonymous = false } = {}) {
  if (!key || !supabase)
    throw new Error("Compras disponíveis apenas no app conectado à loja.");
  const { data } = await supabase.auth.getSession();
  const registered = Boolean(data.session && !data.session.user.is_anonymous);
  if (!registered && !allowAnonymous)
    throw new Error("Entre na sua conta para continuar.");
  const id = registered ? data.session?.user.id : undefined;
  const ready = initialization
    .catch(() => undefined)
    .then(async () => {
      if (!(await Purchases.isConfigured()))
        Purchases.configure(
          id ? { apiKey: key, appUserID: id } : { apiKey: key },
        );
      else if (id && (await Purchases.getAppUserID()) !== id)
        await Purchases.logIn(id);
    });
  initialization = ready;
  await ready;
  return Purchases;
}
export async function billingCountry() {
  if (purchasesAvailable) {
    try {
      // The store may never answer (no Apple account, sandbox hiccup):
      // give up after 3 s and use the device region.
      const storefront = await Promise.race([
        preparePurchases().then((sdk) => sdk.getStorefront()),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);
      if (storefront?.countryCode) return storefront.countryCode;
    } catch {
      /* fallback below */
    }
  }
  return getLocales()[0]?.regionCode ?? "ZZ";
}
