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
export async function preparePurchases() {
  if (!key || !supabase)
    throw new Error("Compras disponíveis apenas no app conectado à loja.");
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous)
    throw new Error("Entre na sua conta para continuar.");
  const id = data.session.user.id;
  const ready = initialization
    .catch(() => undefined)
    .then(async () => {
      if (!(await Purchases.isConfigured()))
        Purchases.configure({ apiKey: key, appUserID: id });
      else if ((await Purchases.getAppUserID()) !== id)
        await Purchases.logIn(id);
    });
  initialization = ready;
  await ready;
  return Purchases;
}
export async function billingCountry() {
  if (purchasesAvailable) {
    try {
      const storefront = await (await preparePurchases()).getStorefront();
      if (storefront?.countryCode) return storefront.countryCode;
    } catch {
      /* fallback below */
    }
  }
  return getLocales()[0]?.regionCode ?? "ZZ";
}
