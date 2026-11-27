import { strToU8, zipSync } from "fflate";
export function makeArchive(data: Record<string, unknown>) {
  const files = Object.fromEntries(
    Object.entries(data).map(([name, value]) => [
      `${name}.json`,
      strToU8(JSON.stringify(value ?? null, null, 2)),
    ]),
  );
  return {
    filename: "rigor-dados.zip",
    zip: Buffer.from(zipSync(files, { level: 5 })).toString("base64"),
  };
}
