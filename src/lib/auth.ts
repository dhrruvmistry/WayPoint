import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins/anonymous";
import { headers } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { NAME } from "./name";

export const auth = betterAuth({
  appName: NAME,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  baseURL:
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  user: { deleteUser: { enabled: true } },
  rateLimit: { storage: "database" },
  plugins: [
    // People can plan before they have an account. Their trips move over when they make one.
    anonymous({
      emailDomainName: "guest.waypoint.invalid",
      onLinkAccount: async ({ anonymousUser, newUser }) => {
        await db.update(schema.trips).set({ userId: newUser.user.id }).where(eq(schema.trips.userId, anonymousUser.user.id));
      },
    }),
    nextCookies(),
  ],
});

export const getUser = cache(async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null);

/** Guests who never made an account are cleared out after 30 days, trips included. */
export async function clearOldGuests() {
  const cutoff = new Date(Date.now() - 30 * 86_400_000);
  await db.delete(schema.user).where(and(eq(schema.user.isAnonymous, true), lt(schema.user.updatedAt, cutoff)));
}
