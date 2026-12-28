import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { usage } from "@/db/schema";

type Who = { id: string; isAnonymous?: boolean | null };

/** Counts one use today and says whether it's still within the limit. */
export async function within(key: string, limit: number) {
  const day = new Date().toISOString().slice(0, 10);
  const [row] = await db.insert(usage).values({ key, day, count: 1 })
    .onConflictDoUpdate({ target: [usage.key, usage.day], set: { count: sql`${usage.count} + 1` } })
    .returning({ count: usage.count });
  return row.count <= limit;
}

/** AI costs money, so each person has a daily share and the whole site has a ceiling. */
export async function mayUseAi(who: Who) {
  const mine = Number(who.isAnonymous ? process.env.AI_LIMIT_GUEST || 8 : process.env.AI_LIMIT_USER || 40);
  return (await within(`ai:${who.id}`, mine)) && (await within("ai:everyone", Number(process.env.AI_LIMIT_TOTAL || 300)));
}
