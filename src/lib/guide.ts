import "server-only";
import { and, between, sql } from "drizzle-orm";
import { db } from "@/db";
import { places } from "@/db/schema";
import { distanceKm, type Point } from "./geo";
import { withoutTwins, type Place } from "./planner";

/** Real places around a point, best known first. They come from Wikivoyage; scripts/guide.ts loads them. */
export async function getPlaces(at: Point, km = 30, limit = 1000): Promise<Place[]> {
  const dLat = km / 111;
  const dLon = km / (111 * Math.max(0.1, Math.cos((at.lat * Math.PI) / 180)));
  const rows = await db
    .select().from(places)
    .where(and(between(places.lat, at.lat - dLat, at.lat + dLat), between(places.lon, at.lon - dLon, at.lon + dLon)))
    .orderBy(sql`${places.fame} + length(${places.about}) / 60.0 desc`)
    .limit(limit * 2);
  // Meals have no Wikipedia page, so sights would push them all out without a share of their own.
  const near = withoutTwins(rows.filter((p) => distanceKm(p, at) <= km));
  const sights = near.filter((p) => p.kind !== "eat" && p.kind !== "drink");
  const food = near.filter((p) => p.kind === "eat" || p.kind === "drink");
  return [...sights.slice(0, limit * 0.55), ...food.slice(0, limit * 0.45)];
}

/** The guide pages that a trip's places came from, for credit. */
export function sourcesOf(used: Place[]) {
  const pages = [...new Set(used.map((p) => p.page.split("/")[0]))].slice(0, 12);
  return pages.map((title) => ({ title, url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}` }));
}
