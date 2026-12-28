import { bigint, boolean, doublePrecision, index, integer, jsonb, pgSchema, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { City } from "@/lib/city";
import type { Interest, Kind, Leg, Pace, Plan } from "@/lib/trip";

/** A schema of its own, which Supabase's public API doesn't expose. */
export const travelai = pgSchema("travelai");

const time = (name: string) => timestamp(name, { withTimezone: true });

/* Tables Better Auth reads and writes */

export const user = travelai.table("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  isAnonymous: boolean("is_anonymous").default(false),
  createdAt: time("created_at").defaultNow().notNull(),
  updatedAt: time("updated_at").defaultNow().notNull(),
});

export const session = travelai.table(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: time("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: time("created_at").defaultNow().notNull(),
    updatedAt: time("updated_at").defaultNow().notNull(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = travelai.table(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: time("access_token_expires_at"),
    refreshTokenExpiresAt: time("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: time("created_at").defaultNow().notNull(),
    updatedAt: time("updated_at").defaultNow().notNull(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = travelai.table("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: time("expires_at").notNull(),
  createdAt: time("created_at").defaultNow().notNull(),
  updatedAt: time("updated_at").defaultNow().notNull(),
});

export const rateLimit = travelai.table("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* WayPoint's own tables */

export const trips = travelai.table(
  "trips",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    origin: jsonb("origin").$type<City>().notNull(),
    cities: jsonb("cities").$type<Leg[]>().notNull(),
    startDate: text("start_date").notNull(),
    people: integer("people").notNull(),
    currency: text("currency").notNull(),
    budget: bigint("budget", { mode: "number" }).notNull(),
    interests: jsonb("interests").$type<Interest[]>().notNull(),
    pace: text("pace").$type<Pace>().notNull(),
    /** Left from an earlier design, no longer read. */
    livery: text("livery").notNull(),
    plan: jsonb("plan").$type<Plan>().notNull(),
    writtenByAi: boolean("written_by_ai").notNull(),
    shareId: text("share_id").unique(),
    createdAt: time("created_at").defaultNow().notNull(),
    updatedAt: time("updated_at").defaultNow().notNull(),
  },
  (t) => [index("trips_user_date_idx").on(t.userId, t.startDate)],
);

/** Every place in the Wikivoyage travel guide. Loaded by scripts/guide.ts. */
export const places = travelai.table(
  "places",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").$type<Kind>().notNull(),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    about: text("about").notNull(),
    fame: integer("fame").notNull(),
    page: text("page").notNull(),
    price: text("price"),
    hours: text("hours"),
    address: text("address"),
    image: text("image"),
    url: text("url"),
  },
  (t) => [index("places_spot_idx").on(t.lat, t.lon)],
);

export const usage = travelai.table(
  "usage",
  { key: text("key").notNull(), day: text("day").notNull(), count: integer("count").notNull() },
  (t) => [primaryKey({ columns: [t.key, t.day] })],
);

export type Trip = typeof trips.$inferSelect;
