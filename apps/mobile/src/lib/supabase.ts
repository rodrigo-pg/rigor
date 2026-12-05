import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { identifyAnalytics } from "./analytics";
import { identifyForErrors } from "./sentry";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          ...(Platform.OS !== "web" && {
            storage: {
              getItem: SecureStore.getItemAsync,
              setItem: SecureStore.setItemAsync,
              removeItem: SecureStore.deleteItemAsync,
            },
          }),
        },
      })
    : undefined;
export const backendEnabled = Boolean(
  supabase && process.env.EXPO_PUBLIC_API_URL,
);
supabase?.auth.onAuthStateChange((_event, session) => {
  identifyForErrors(session?.user.id);
  identifyAnalytics(session?.user.id);
});
