import { expect, test } from "bun:test";
import { supabaseStorage } from "./storage";

const path = "owner/2026-11/photo.jpg";
const endpoint = `/object/upload/sign/meal-photos/${path}`;

test("signs a private upload only for the requested object and without upsert", async () => {
  const storage = supabaseStorage(
    "https://storage.example",
    "server-secret",
    "meal-photos",
    async (url, options) => {
      expect(new URL(url).pathname).toBe(`/storage/v1${endpoint}`);
      expect(options?.method).toBe("POST");
      const headers = new Headers(options?.headers);
      expect(headers.get("authorization")).toBe("Bearer server-secret");
      expect(headers.has("x-upsert")).toBe(false);
      return Response.json({ url: `${endpoint}?token=signed` });
    },
  );
  expect(await storage.signUpload(path)).toBe(
    `https://storage.example/storage/v1${endpoint}?token=signed`,
  );
  for (const url of [
    `${endpoint}?notoken=wrong`,
    `${endpoint}.other?token=signed`,
    `https://other.example${endpoint}?token=signed`,
  ]) {
    const invalid = supabaseStorage(
      "https://storage.example",
      "secret",
      "meal-photos",
      async () => Response.json({ url }),
    );
    await expect(invalid.signUpload(path)).rejects.toMatchObject({
      status: 503,
    });
  }
});

test("downloads through authenticated storage and enforces the byte ceiling without Content-Length", async () => {
  const storage = supabaseStorage(
    "https://storage.example",
    "secret",
    "meal-photos",
    async (url, options) => {
      expect(new URL(url).pathname).toBe(
        `/storage/v1/object/authenticated/meal-photos/${path}`,
      );
      expect(options?.method).toBe("GET");
      return new Response(new Uint8Array([1, 2, 3]));
    },
  );
  expect(await storage.download(path, 3)).toEqual(new Uint8Array([1, 2, 3]));
  await expect(storage.download(path, 2)).rejects.toMatchObject({
    status: 422,
    code: "PHOTO_TOO_LARGE",
  });
});
