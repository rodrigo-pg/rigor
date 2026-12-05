import { copyFor, pickLocale } from "@rigor/i18n";
import { getLocales } from "expo-localization";

/** Device language at startup; changing it in the OS restarts the app. */
export const locale = pickLocale(getLocales().map((item) => item.languageTag));
export const copy = copyFor(locale);
