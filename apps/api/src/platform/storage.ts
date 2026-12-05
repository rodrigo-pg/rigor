import { AppError } from "./http";

export type ObjectStorage = {
  put: (
    path: string,
    bytes: Uint8Array<ArrayBuffer>,
    type?: "image/jpeg" | "application/zip",
  ) => Promise<void>;
  sign: (path: string) => Promise<string>;
  remove: (path: string) => Promise<void>;
};
export type SignedObjectStorage = ObjectStorage & {
  signUpload: (path: string) => Promise<string>;
  download: (path: string, maxBytes: number) => Promise<Uint8Array>;
};
const unavailable = () =>
  new AppError(
    503,
    "PHOTO_STORAGE_UNAVAILABLE",
    "O armazenamento privado de fotos está indisponível.",
  );
export function supabaseStorage(
  url: string,
  key: string,
  bucket: string,
  fetcher: (url: string, init?: RequestInit) => Promise<Response> = fetch,
): SignedObjectStorage {
  const root = `${url.replace(/\/$/, "")}/storage/v1`;
  const request = async (
    endpoint: string,
    method: string,
    body?: string | Uint8Array<ArrayBuffer>,
    type = "application/json",
  ) => {
    const response = await fetcher(`${root}${endpoint}`, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        apikey: key,
        "content-type": type,
        "cache-control": "no-store",
      },
      body,
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!response?.ok) throw unavailable();
    return response;
  };
  return {
    async put(path, bytes, type = "image/jpeg") {
      await request(`/object/${bucket}/${path}`, "POST", bytes, type);
    },
    async sign(path) {
      const response = await request(
        `/object/sign/${bucket}/${path}`,
        "POST",
        JSON.stringify({ expiresIn: 300 }),
      );
      const json: unknown = await response.json().catch(() => null);
      if (
        !json ||
        typeof json !== "object" ||
        !("signedURL" in json) ||
        typeof json.signedURL !== "string" ||
        !json.signedURL.startsWith(`/object/sign/${bucket}/`)
      )
        throw unavailable();
      return `${root}${json.signedURL}`;
    },
    async signUpload(path) {
      const endpoint = `/object/upload/sign/${bucket}/${path}`;
      const response = await request(endpoint, "POST", "{}");
      const data: unknown = await response.json().catch(() => null);
      if (
        !data ||
        typeof data !== "object" ||
        !("url" in data) ||
        typeof data.url !== "string" ||
        !data.url.startsWith(`${endpoint}?`)
      )
        throw unavailable();
      const signed = new URL(`${root}${data.url}`);
      if (!signed.searchParams.get("token")) throw unavailable();
      return signed.href;
    },
    async download(path, maxBytes) {
      const response = await request(
        `/object/authenticated/${bucket}/${path}`,
        "GET",
      );
      const reader = response.body?.getReader();
      if (!reader) throw unavailable();
      const bytes = new Uint8Array(maxBytes);
      let offset = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return bytes.subarray(0, offset);
          if (offset + value.length > maxBytes)
            throw new AppError(
              422,
              "PHOTO_TOO_LARGE",
              "A foto excede o tamanho permitido.",
            );
          bytes.set(value, offset);
          offset += value.length;
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    },
    async remove(path) {
      await request(
        `/object/${bucket}`,
        "DELETE",
        JSON.stringify({ prefixes: [path] }),
      );
    },
  };
}
