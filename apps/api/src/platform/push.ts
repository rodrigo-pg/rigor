import { z } from "zod";

export type PushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
};
/** Returns tokens the provider reported as no longer registered. */
export type PushSender = (
  messages: PushMessage[],
) => Promise<{ invalid: string[] }>;

export function expoPush(accessToken?: string): PushSender {
  return async (messages) => {
    if (!messages.length) return { invalid: [] };
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(
        messages.map((message) => ({ ...message, sound: "default" })),
      ),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Push provider unavailable");
    const result = z
      .object({
        data: z.array(
          z.object({
            status: z.string(),
            details: z.object({ error: z.string().optional() }).optional(),
          }),
        ),
      })
      .parse(await response.json());
    return {
      invalid: result.data.flatMap((ticket, index) =>
        ticket.status === "error" &&
        ticket.details?.error === "DeviceNotRegistered"
          ? [messages[index]?.to ?? ""]
          : [],
      ),
    };
  };
}
