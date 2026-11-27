import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export function connect(url: string) {
  return drizzle(postgres(url, { prepare: false, max: 10 }));
}
export type Db = ReturnType<typeof connect>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
