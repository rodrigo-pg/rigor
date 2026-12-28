import { treaty } from "@elysiajs/eden";
import type { App } from "@rigor/api";
import { locale } from "./i18n";
import { supabase } from "./supabase";

const authenticatedFetch = async (
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
) => {
  const headers = new Headers(init?.headers);
  headers.set("accept-language", locale);
  const current = await supabase?.auth.getSession();
  const token = current?.data.session?.access_token;
  if (token) headers.set("authorization", `Bearer ${token}`);
  const response = await fetch(input, { ...init, headers });
  if (response.status !== 401 || !token || !supabase) return response;
  const refreshed = await supabase.auth.refreshSession();
  if (!refreshed.data.session) return response;
  headers.set("authorization", `Bearer ${refreshed.data.session.access_token}`);
  return fetch(input, { ...init, headers });
};
export const api = treaty<App>(
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000",
  {
    fetcher: authenticatedFetch as typeof fetch,
    // Keep dates as the strings the API types declare. With parsing on,
    // "2026-12-14" became a Date: the weekly review id turned into
    // "Mon Dec 14 2026 …" in the URL (400) and `${end}T12:00:00Z` was invalid.
    parseDate: false,
  },
);
