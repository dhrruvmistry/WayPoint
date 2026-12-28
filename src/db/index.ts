import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to a Postgres connection string.");

// Supabase's transaction pooler doesn't support prepared statements, and queries
// hang if several are sent down one connection without waiting for each reply.
const options = { prepare: false, max: 10, max_pipeline: 1, idle_timeout: 20 };
export const client = postgres(url, options);
export const db = drizzle(client, { schema });
