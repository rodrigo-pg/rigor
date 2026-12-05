import { z } from "zod";
import { AppError } from "../../platform/http";

export type TextScreening = ((text: string) => Promise<boolean>) & {
  image?: (jpeg: string) => Promise<boolean>;
};
export function openAiTextScreening(key: string, model: string): TextScreening {
  const moderate = async (input: unknown) => {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model, input }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Moderation unavailable");
    const result = z
      .object({
        results: z.array(z.object({ flagged: z.boolean() })).length(1),
      })
      .parse(await response.json());
    return result.results[0]?.flagged ?? true;
  };
  return Object.assign((text: string) => moderate(text), {
    image: (jpeg: string) =>
      moderate([
        {
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${jpeg}` },
        },
      ]),
  });
}
export async function screenText(text: string, screening?: TextScreening) {
  if (!screening || !text) return;
  const flagged = await screening(text).catch(() => {
    throw new AppError(
      503,
      "SOCIAL_MODERATION_UNAVAILABLE",
      "Não deu para verificar o texto. Tente novamente.",
    );
  });
  if (flagged)
    throw new AppError(
      422,
      "SOCIAL_CONTENT_REJECTED",
      "Revise o texto antes de publicar.",
    );
}
export type ImageScreening = (jpeg: string) => Promise<boolean>;
/** Uses the same moderation model when it accepts images; without a provider the post is accepted and relies on reports. */
export async function screenImage(
  jpeg: string,
  screening?: TextScreening & { image?: ImageScreening },
) {
  if (!screening?.image) return;
  const flagged = await screening.image(jpeg).catch(() => {
    throw new AppError(
      503,
      "SOCIAL_MODERATION_UNAVAILABLE",
      "Não deu para verificar a foto. Tente novamente.",
    );
  });
  if (flagged)
    throw new AppError(
      422,
      "SOCIAL_CONTENT_REJECTED",
      "Escolha outra foto para publicar.",
    );
}
