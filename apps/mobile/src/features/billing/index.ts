import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { track } from "../../lib/analytics";
import { api } from "../../lib/api";
import { reportFailure } from "../../lib/sentry";
import { backendEnabled } from "../../lib/supabase";
import {
  billingCountry,
  preparePurchases,
  purchasesAvailable,
} from "./purchases";

export const billingKey = ["billing", "status"] as const;
const regionKey = ["billing", "region"] as const;
export function useBillingStatus(enabled = true) {
  const region = useQuery({
    queryKey: regionKey,
    enabled: enabled && backendEnabled,
    staleTime: Infinity,
    queryFn: async () => {
      const result = await api.v1.billing.region.post({
        country: await billingCountry(),
      });
      if (result.error || !result.data || "error" in result.data)
        throw new Error("Não deu para confirmar a região.");
      return result.data;
    },
  });
  return useQuery({
    queryKey: billingKey,
    enabled: enabled && backendEnabled && region.isSuccess,
    queryFn: async () => {
      const result = await api.v1.billing.status.get();
      if (result.error || !result.data || "error" in result.data)
        throw new Error("Não deu para verificar sua assinatura.");
      return result.data;
    },
  });
}
export function useOfferings() {
  return useQuery({
    queryKey: ["billing", "offerings"],
    enabled: purchasesAvailable && backendEnabled,
    queryFn: async () => {
      const sdk = await preparePurchases({ browseOnly: true });
      const offerings = await sdk.getOfferings().catch((cause: unknown) => {
        reportFailure("billing_offerings", cause);
        throw cause;
      });
      const items = offerings.current?.availablePackages ?? [];
      return items.filter(
        (p) =>
          p.packageType === sdk.PACKAGE_TYPE.ANNUAL ||
          p.packageType === sdk.PACKAGE_TYPE.MONTHLY,
      );
    },
  });
}
type Package = NonNullable<ReturnType<typeof useOfferings>["data"]>[number];
export function usePurchase() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (
      action:
        | { type: "purchase"; item: Package }
        | { type: "restore" | "sync" },
    ) => {
      if (action.type !== "sync") {
        const sdk = await preparePurchases();
        if (action.type === "restore") await sdk.restorePurchases();
        else if (action.type === "purchase") {
          try {
            await sdk.purchasePackage(action.item);
            track("purchase_completed");
          } catch (error) {
            if (
              typeof error === "object" &&
              error &&
              "userCancelled" in error &&
              error.userCancelled === true
            )
              return null;
            throw error;
          }
        }
      }
      const result = await api.v1.billing.sync.post();
      if (result.error || !result.data || "error" in result.data)
        throw new Error("Compra não confirmada. Tente verificar novamente.");
      return result.data;
    },
    onSuccess: (value) => {
      if (value) cache.setQueryData(billingKey, value);
    },
  });
}

/**
 * Buys a package by identifier right after sign-up (outside React Query) and
 * confirms it with the API. Returns null when the person cancels.
 */
export async function subscribeTo(identifier: string) {
  const sdk = await preparePurchases();
  const item = (await sdk.getOfferings()).current?.availablePackages.find(
    (p) => p.identifier === identifier,
  );
  if (!item) throw new Error("Plano indisponível na loja.");
  try {
    await sdk.purchasePackage(item);
    track("purchase_completed");
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "userCancelled" in error &&
      error.userCancelled === true
    )
      return null;
    throw error;
  }
  const result = await api.v1.billing.sync.post();
  if (result.error || !result.data || "error" in result.data)
    throw new Error("Compra não confirmada. Tente verificar novamente.");
  return result.data;
}
